import type { ReactNode } from 'react';
import { Dumbbell, type LucideIcon } from 'lucide-react';
import styles from './Page.module.css';

/**
 * Page frame: a header (white bar on desktop, dark top bar with a logo tile on phones) and the
 * padded content area. One DOM, so each action exists once.
 */
export function Page({
  title,
  subtitle,
  badge,
  actions,
  icon: Icon = Dumbbell,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <>
      <header className={styles.header}>
        <span className={styles.logo}>
          <Icon size={16} aria-hidden="true" />
        </span>
        <div className={styles.titles}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>{title}</h1>
            {badge}
          </div>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </header>
      <div className={styles.content}>{children}</div>
    </>
  );
}
