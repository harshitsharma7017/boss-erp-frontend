import type { ReactNode } from 'react';
import styles from './Inquiries.module.css';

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

/** "+91" prefix and the 10 digits (as on Staff Directory); the caller adds the prefix when it sends. */
export function PhoneField({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (digits: string) => void;
}) {
  return (
    <Field id={id} label={label} hint={hint}>
      <div className={styles.phoneRow}>
        <span className={styles.prefix} aria-hidden="true">
          +91
        </span>
        <input
          id={id}
          className={styles.input}
          inputMode="numeric"
          autoComplete="off"
          maxLength={10}
          required
          placeholder="9XXXXXXXXX"
          aria-describedby={hint ? `${id}-hint` : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        />
      </div>
    </Field>
  );
}
