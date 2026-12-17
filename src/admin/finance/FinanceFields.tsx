import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './Finance.module.css';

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

/** An amount in rupees: a visible "₹" prefix, a decimal keypad, and the parsing left to the caller. */
export function MoneyField({
  id,
  label,
  value,
  onChange,
  required = true,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (text: string) => void;
  required?: boolean;
  hint?: string;
}) {
  const { t } = useTranslation();
  return (
    <Field id={id} label={label} hint={hint}>
      <div className={styles.moneyRow}>
        <span className={styles.prefix} aria-hidden="true">
          {t('money.rupees')}
        </span>
        <input
          id={id}
          className={`${styles.input} ${styles.num}`}
          inputMode="decimal"
          autoComplete="off"
          required={required}
          aria-describedby={hint ? `${id}-hint` : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </Field>
  );
}

export function CheckField({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className={styles.check} htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
