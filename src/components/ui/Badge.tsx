import type { ReactNode } from 'react';
import styles from './Badge.module.css';

export type Tone = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'primary' | 'tertiary';

/** Pill with an optional leading dot. Text is always present, so colour is never the only signal. */
export function Badge({
  tone = 'neutral',
  dot,
  children,
  className = '',
}: {
  tone?: Tone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={`${styles.badge} ${styles[tone]} ${className}`}>
      {dot && <span className={styles.dot} aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Numeric count badge (nav items, section headings). Hidden when 0. */
export function CountBadge({
  count,
  tone = 'primary',
  label,
}: {
  count: number;
  tone?: 'primary' | 'error' | 'neutral';
  /** Accessible text, e.g. "3 unread". The visible number is hidden from screen readers. */
  label?: string;
}) {
  if (count <= 0) return null;
  return (
    <span className={`${styles.count} ${styles[`count_${tone}`]} tnum`}>
      <span aria-hidden="true">{count > 99 ? '99+' : count}</span>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
