import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import { financeErrorMessage } from './financeErrors';
import styles from './Finance.module.css';

/**
 * A sheet with a form: Cancel and a submit button, and the API error (or a form-level `message`) in a
 * role="alert" under the fields. Callers render it only while open, so state resets between uses.
 */
export function FormSheet({
  title,
  submitLabel,
  onClose,
  onSubmit,
  pending,
  error,
  message,
  danger,
  tall,
  children,
}: {
  title: string;
  submitLabel: string;
  onClose: () => void;
  onSubmit: () => void;
  pending: boolean;
  error?: unknown;
  message?: string | null;
  danger?: boolean;
  tall?: boolean;
  children: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const text = message ?? (error ? financeErrorMessage(t, error, i18n.language) : null);
  return (
    <Sheet open onClose={onClose} title={title} focusTitle tall={tall}>
      <form
        className={styles.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        {children}
        {text && (
          <p role="alert" className={styles.error}>
            {text}
          </p>
        )}
        <div className={styles.actions}>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={pending}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
