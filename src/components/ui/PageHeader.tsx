import type { ReactNode } from 'react';
import { ThemeToggle } from './ThemeToggle';
import styles from './PageHeader.module.css';

/** Page title block with actions and the theme toggle. Sticky under the shell top bar. */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className={styles.header}>
      <div className={styles.titles}>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      <div className={styles.actions}>
        <ThemeToggle />
        {actions}
      </div>
    </header>
  );
}

/** Standard page body: max 1440 px, 24 px margins (16 on phones). */
export function PageBody({ children }: { children: ReactNode }) {
  return <div className={styles.body}>{children}</div>;
}
