import type { ReactNode } from 'react';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import { useTranslation } from 'react-i18next';
import styles from './Community.module.css';

/** A small confirmation sheet. Focus lands on the title; Escape and Cancel return it to the opener. */
export function ConfirmSheet({
  open,
  title,
  body,
  confirmLabel,
  danger,
  pending,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  pending?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} title={title} focusTitle>
      <div className={styles.form}>
        <p>{body}</p>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <div className={styles.sheetActions}>
          <Button onClick={onClose}>{t('moderation.cancel')}</Button>
          <Button variant={danger ? 'danger' : 'primary'} disabled={pending} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
