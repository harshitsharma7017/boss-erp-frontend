import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';
import { Link, type LinkProps } from 'react-router';
import { Search, type LucideIcon } from 'lucide-react';
import { initials } from '../../lib/initials';
import styles from './ui.module.css';

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

type Variant = 'secondary' | 'primary' | 'dark' | 'danger' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'md' | 'sm';
  icon?: LucideIcon;
  /** On phones show only the icon (the text stays as the accessible name). Needs `icon`. */
  compact?: boolean;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  compact,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        styles.btn,
        variant !== 'secondary' && styles[variant],
        size === 'sm' && styles.sm,
        compact && styles.compact,
        className,
      )}
      {...rest}
    >
      {Icon && <Icon size={14} aria-hidden="true" />}
      {compact ? <span className={styles.compactLabel}>{children}</span> : children}
    </button>
  );
}

/** A link that looks like a Button. */
export function LinkButton({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  compact,
  children,
  className,
  ...rest
}: LinkProps & { variant?: Variant; size?: 'md' | 'sm'; icon?: LucideIcon; compact?: boolean }) {
  return (
    <Link
      className={cx(
        styles.btn,
        variant !== 'secondary' && styles[variant],
        size === 'sm' && styles.sm,
        compact && styles.compact,
        className,
      )}
      {...rest}
    >
      {Icon && <Icon size={14} aria-hidden="true" />}
      {compact ? <span className={styles.compactLabel}>{children}</span> : children}
    </Link>
  );
}

/** Icon-only button: `label` is required and becomes the accessible name. */
export function IconButton({
  icon: Icon,
  label,
  className,
  children,
  type = 'button',
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & {
  icon: LucideIcon;
  label: string;
}) {
  return (
    <button type={type} aria-label={label} className={cx(styles.iconBtn, className)} {...rest}>
      <Icon size={16} aria-hidden="true" />
      {children}
    </button>
  );
}

export function Card({
  alert,
  pad,
  className,
  as: Tag = 'div',
  children,
  ...rest
}: {
  alert?: boolean;
  pad?: boolean;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'li';
  children: ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, 'className' | 'children'>) {
  return (
    <Tag
      className={cx(styles.card, alert && styles.cardAlert, pad && styles.cardPad, className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** KPI tile: label (with optional icon), big value and an optional badge. */
export function StatCard({
  label,
  value,
  icon: Icon,
  badge,
  alert,
  title,
}: {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  badge?: ReactNode;
  alert?: boolean;
  /** Use for text values (e.g. "Thu Evening") instead of a big number. */
  title?: boolean;
}) {
  return (
    <Card alert={alert} className={styles.stat}>
      <div className={styles.statHead}>
        <span>{label}</span>
        {Icon && <Icon size={14} aria-hidden="true" />}
      </div>
      <div className={styles.statBody}>
        <span className={title ? styles.statTitle : styles.statValue}>{value}</span>
        {badge}
      </div>
    </Card>
  );
}

export type Tone = 'neutral' | 'success' | 'warning' | 'critical' | 'info' | 'dark';

export function Badge({
  tone = 'neutral',
  dot,
  children,
  className,
}: {
  tone?: Tone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={cx(styles.badge, tone !== 'neutral' && styles[`t-${tone}`], className)}>
      {dot && <span className={styles.dot} aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Initials avatar; there is no photo API. Decorative: the name is always next to it. */
export function Avatar({ name, large, xl }: { name: string; large?: boolean; xl?: boolean }) {
  return (
    <span
      className={cx(styles.avatar, large && styles.avatarLg, xl && styles.avatarXl)}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export interface TabItem<T extends string> {
  id: T;
  label: string;
}

/** Segmented tabs: a tablist, each tab a button. */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div className={styles.tabs} role="tablist" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={item.id === value}
          className={styles.tab}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function SearchInput({
  label,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'aria-label'> & { label: string }) {
  return (
    <div className={styles.field}>
      <Search size={14} className={styles.fieldIcon} aria-hidden="true" />
      <input
        type="search"
        aria-label={label}
        className={cx(styles.input, styles.search)}
        {...rest}
      />
    </div>
  );
}

export function SelectField({
  label,
  className,
  children,
  ...rest
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'aria-label'> & { label: string }) {
  return (
    <select aria-label={label} className={cx(styles.select, className)} {...rest}>
      {children}
    </select>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className={styles.empty}>
      {Icon && <Icon size={22} className={styles.emptyIcon} aria-hidden="true" />}
      <p className={styles.emptyTitle}>{title}</p>
      {children && <p>{children}</p>}
    </div>
  );
}

/** Wide tables scroll inside this wrapper, never the page. */
export function Table({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className={styles.tableWrap} role="region" aria-label={label} tabIndex={0}>
      <table className={styles.table}>{children}</table>
    </div>
  );
}
