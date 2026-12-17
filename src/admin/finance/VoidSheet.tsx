import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NOTE_MAX } from '@contract';
import { Field } from './FinanceFields';
import { FormSheet } from './FormSheet';
import styles from './Finance.module.css';

/** Owner only: void a membership or payment. A reason is required and is kept with the row. */
export function VoidSheet({
  title,
  intro,
  pending,
  error,
  onClose,
  onVoid,
}: {
  title: string;
  intro: string;
  pending: boolean;
  error?: unknown;
  onClose: () => void;
  onVoid: (reason: string) => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  return (
    <FormSheet
      title={title}
      submitLabel={t('finance.void.confirm')}
      danger
      onClose={onClose}
      onSubmit={() => {
        if (!reason.trim()) return setMessage(t('finance.void.reasonRequired'));
        setMessage(null);
        onVoid(reason.trim());
      }}
      pending={pending}
      error={error}
      message={message}
    >
      <p>{intro}</p>
      <Field id="void-reason" label={t('finance.void.reason')} hint={t('finance.void.hint')}>
        <textarea
          id="void-reason"
          className={styles.input}
          rows={3}
          maxLength={NOTE_MAX}
          aria-describedby="void-reason-hint"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
    </FormSheet>
  );
}
