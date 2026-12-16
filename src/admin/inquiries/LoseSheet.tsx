import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { INQUIRY_LOST_NOTE_MAX, INQUIRY_LOST_REASONS, type InquiryLostReason } from '@contract';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import { Field } from './InquiryFields';
import { inquiryErrorMessage } from './inquiryErrors';
import { useInquiryMutations } from './inquiriesQueries';
import styles from './Inquiries.module.css';

/** Mark an open inquiry lost: a reason (required) and an optional note. */
export function LoseSheet({
  open,
  inquiryId,
  onClose,
  onDone,
}: {
  open: boolean;
  inquiryId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { lose } = useInquiryMutations();
  const [reason, setReason] = useState<InquiryLostReason | ''>('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <Sheet open={open} onClose={onClose} title={t('inquiries.lose.title')} focusTitle>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (!reason) return;
          setError(null);
          lose.mutate(
            { id: inquiryId, reason, ...(note.trim() && { note: note.trim() }) },
            {
              onSuccess: () => {
                setReason('');
                setNote('');
                onDone();
              },
              onError: (err) => setError(inquiryErrorMessage(t, err)),
            },
          );
        }}
      >
        <fieldset className={styles.radios}>
          <legend className={styles.legend}>{t('inquiries.lose.reason')}</legend>
          {INQUIRY_LOST_REASONS.map((r) => (
            <label key={r} className={styles.radio}>
              <input
                type="radio"
                name="inq-lost-reason"
                required
                value={r}
                checked={reason === r}
                onChange={() => setReason(r)}
              />
              {t(`inquiries.lostReason.${r}`)}
            </label>
          ))}
        </fieldset>
        <Field id="inq-lose-note" label={t('inquiries.lose.note')}>
          <textarea
            id="inq-lose-note"
            className={styles.input}
            rows={2}
            maxLength={INQUIRY_LOST_NOTE_MAX}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        <p className={styles.hint}>{t('inquiries.lose.purgeNote')}</p>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <Button onClick={onClose}>{t('inquiries.lose.cancel')}</Button>
          <Button type="submit" variant="danger" disabled={lose.isPending || !reason}>
            {t('inquiries.lose.confirm')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
