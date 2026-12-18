import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import styles from './Preview.module.css';

/** A visible label above one control; the hint is tied to the control by `${id}-hint`. */
export function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * A sheet holding a form: Cancel and a submit button, and a form-level `message` in a role="alert"
 * under the fields. Callers render it only while open, so its fields start fresh each time.
 */
export function FormSheet({
  title,
  submitLabel,
  onClose,
  onSubmit,
  message,
  danger,
  tall,
  children,
}: {
  title: string;
  submitLabel: string;
  onClose: () => void;
  onSubmit: () => void;
  message?: string | null;
  danger?: boolean;
  tall?: boolean;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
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
        {message && (
          <p role="alert" className={styles.error}>
            {message}
          </p>
        )}
        <div className={styles.actions}>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** A confirmation after a local change, for example "Added to this preview (not saved)". */
export function StatusNote({ children }: { children: ReactNode }) {
  return (
    <p role="status" className={styles.status}>
      <Check size={16} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** A bar with `role="progressbar"`; `text` is what a screen reader hears ("11 of 20, 55%"). */
export function ProgressBar({
  label,
  value,
  max,
  text,
}: {
  label: string;
  value: number;
  max: number;
  text: string;
}) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div
      className={styles.bar}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      aria-valuetext={text}
    >
      <span className={styles.fill} style={{ '--ratio': ratio } as CSSProperties} />
    </div>
  );
}
