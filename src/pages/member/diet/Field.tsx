import type { ReactNode } from 'react';
import styles from './Diet.module.css';

/** A labelled control. The error sits beside the label, not inside it, so it stays out of the control's name. */
export function Field({
  label,
  error,
  wide,
  children,
}: {
  label: string;
  error?: string | false | undefined;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`${styles.field} ${wide ? styles.fieldWide : ''}`}>
      <label className={styles.fieldBox}>
        <span className={styles.fieldLabel}>{label}</span>
        {children}
      </label>
      {error && <span className={styles.fieldError}>{error}</span>}
    </div>
  );
}
