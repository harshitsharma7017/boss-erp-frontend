import type { ComponentType, HTMLAttributes, ReactNode } from 'react';
import type { LucideProps } from 'lucide-react';
import styles from './Card.module.css';

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'section' | 'div' | 'article' | 'li';
  padded?: boolean;
}

/** Surface container with a 1 px ghost border; no heavy shadow. */
export function Card({ as: Tag = 'section', padded = true, className = '', ...rest }: CardProps) {
  return <Tag className={`${styles.card} ${padded ? styles.padded : ''} ${className}`} {...rest} />;
}

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  headingId?: string;
}

export function CardHeader({ title, subtitle, action, headingId }: CardHeaderProps) {
  return (
    <div className={styles.cardHeader}>
      <div>
        <h2 id={headingId} className={styles.cardTitle}>
          {title}
        </h2>
        {subtitle && <p className={styles.cardSub}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: ReactNode;
  icon?: ComponentType<LucideProps>;
  /** Right-aligned secondary line, e.g. "1 late · 1 missed". */
  hint?: ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'error';
  /** Alert variant: error-container fill, for something that needs action now. */
  alert?: boolean;
  /** Smaller value type for toolbars/KPI rows with text values. */
  compact?: boolean;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = 'default',
  alert,
  compact,
}: StatCardProps) {
  return (
    <div className={`${styles.stat} ${alert ? styles.alert : ''} ${compact ? styles.compact : ''}`}>
      <div className={styles.statTop}>
        <span className={styles.statLabel}>{label}</span>
        {Icon && <Icon size={16} aria-hidden="true" className={styles.statIcon} />}
      </div>
      <div className={styles.statBottom}>
        <span className={`${styles.statValue} tnum`}>{value}</span>
        {hint && <span className={`${styles.statHint} ${styles[tone]}`}>{hint}</span>}
      </div>
    </div>
  );
}
