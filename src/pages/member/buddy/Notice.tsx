import type { ReactNode } from 'react';
import { CircleCheck, Info } from 'lucide-react';
import styles from './Cards.module.css';

/** A status message in the Partners screens: a tinted bar with an icon, announced politely. */
export function Notice({
  tone = 'success',
  children,
}: {
  tone?: 'success' | 'warning';
  children: ReactNode;
}) {
  const Icon = tone === 'success' ? CircleCheck : Info;
  return (
    <p role="status" className={`${styles.notice} ${styles[tone]}`}>
      <Icon size={16} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
