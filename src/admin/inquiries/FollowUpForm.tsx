import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { INQUIRY_FOLLOW_UP_MAX_DAYS, INQUIRY_FOLLOW_UP_NOTE_MAX } from '@contract';
import { Button, Card } from '../../components/ui/ui';
import { addDays, todayIst, tomorrow } from '../../lib/dates';
import { Field } from './InquiryFields';
import { inquiryErrorMessage } from './inquiryErrors';
import { useInquiryMutations } from './inquiriesQueries';
import styles from './Inquiries.module.css';

/** Log a call or visit and the next follow-up date (tomorrow by default). Open inquiries only. */
export function FollowUpForm({ inquiryId }: { inquiryId: string }) {
  const { t } = useTranslation();
  const { addFollowUp } = useInquiryMutations();
  const [note, setNote] = useState('');
  const [next, setNext] = useState(tomorrow());
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const today = todayIst();

  return (
    <Card as="section" className={styles.section} aria-labelledby="inq-follow-title">
      <h2 id="inq-follow-title">{t('inquiries.followUp.title')}</h2>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          setSaved(false);
          addFollowUp.mutate(
            { id: inquiryId, note: note.trim(), nextFollowUpOn: next },
            {
              onSuccess: () => {
                setNote('');
                setNext(tomorrow());
                setSaved(true);
              },
              onError: (err) => setError(inquiryErrorMessage(t, err)),
            },
          );
        }}
      >
        <Field id="inq-fu-note" label={t('inquiries.followUp.note')}>
          <textarea
            id="inq-fu-note"
            className={styles.input}
            rows={3}
            required
            maxLength={INQUIRY_FOLLOW_UP_NOTE_MAX}
            aria-describedby="inq-fu-count"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <span id="inq-fu-count" className={styles.hint}>
            {t('inquiries.followUp.counter', {
              count: note.length,
              max: INQUIRY_FOLLOW_UP_NOTE_MAX,
            })}
          </span>
        </Field>
        <Field id="inq-fu-next" label={t('inquiries.followUp.next')}>
          <input
            id="inq-fu-next"
            className={styles.input}
            type="date"
            required
            min={today}
            max={addDays(today, INQUIRY_FOLLOW_UP_MAX_DAYS)}
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </Field>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <p role="status" className={styles.notice}>
          {saved ? t('inquiries.followUp.saved') : ''}
        </p>
        <div className={styles.actions}>
          <Button type="submit" variant="primary" disabled={addFollowUp.isPending}>
            {t('inquiries.followUp.save')}
          </Button>
        </div>
      </form>
    </Card>
  );
}
