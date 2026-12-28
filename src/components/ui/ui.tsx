import { useLayoutEffect, useRef, useState } from 'react';
import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  KeyboardEvent,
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

/** A plain anchor (an outside link such as wa.me or sms:) that looks like a Button. */
export function AnchorButton({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  className,
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: Variant;
  size?: 'md' | 'sm';
  icon?: LucideIcon;
}) {
  return (
    <a
      className={cx(
        styles.btn,
        variant !== 'secondary' && styles[variant],
        size === 'sm' && styles.sm,
        className,
      )}
      {...rest}
    >
      {Icon && <Icon size={14} aria-hidden="true" />}
      {children}
    </a>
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

/** KPI tile: label, big value and an optional badge. */
export function StatCard({
  label,
  value,
  badge,
  alert,
  title,
}: {
  label: string;
  value: ReactNode;
  badge?: ReactNode;
  alert?: boolean;
  /** Use for text values (e.g. "Thu Evening") instead of a big number. */
  title?: boolean;
}) {
  return (
    <Card alert={alert} className={styles.stat}>
      <div className={styles.statHead}>
        <span>{label}</span>
      </div>
      <div className={styles.statBody}>
        <span className={title ? styles.statTitle : styles.statValue}>{value}</span>
        {badge}
      </div>
    </Card>
  );
}

export type Tone = 'neutral' | 'success' | 'warning' | 'critical' | 'dark';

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

/**
 * Profile photo (`src`) or initials. Decorative: the name is always next to it.
 * `ring` draws the gold ring (unseen story, matched partner); it never carries meaning alone.
 */
export function Avatar({
  name,
  large,
  xl,
  ring,
  src,
}: {
  name: string;
  large?: boolean;
  xl?: boolean;
  ring?: boolean;
  /** The user's own photo; initials show when absent or when it fails to load. */
  src?: string | null;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  const photo = src && src !== broken ? src : null;
  return (
    <span
      className={cx(
        styles.avatar,
        large && styles.avatarLg,
        xl && styles.avatarXl,
        ring && styles.avatarRing,
      )}
      aria-hidden="true"
    >
      {photo ? (
        <img className={styles.avatarImg} src={photo} alt="" onError={() => setBroken(photo)} />
      ) : (
        initials(name)
      )}
    </span>
  );
}

export interface TabItem<T extends string> {
  id: T;
  label: string;
  /** Optional count badge shown after the label. */
  count?: number;
}

/**
 * Segmented tabs: a tablist, each tab a button. Arrow keys, Home and End move between tabs.
 * Give `idPrefix` to link each tab to a tabpanel: the panel needs `id={`${idPrefix}-panel`}`
 * and `aria-labelledby={`${idPrefix}-tab-${value}`}`. With `scroll` the row scrolls sideways
 * instead of wrapping.
 */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
  idPrefix,
  scroll,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  idPrefix?: string;
  scroll?: boolean;
}) {
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const i = items.findIndex((x) => x.id === value);
    const next =
      e.key === 'ArrowRight'
        ? (i + 1) % items.length
        : e.key === 'ArrowLeft'
          ? (i - 1 + items.length) % items.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? items.length - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    onChange(items[next]!.id);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  }
  return (
    <div
      className={cx(styles.tabs, scroll && styles.tabsScroll)}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          id={idPrefix ? `${idPrefix}-tab-${item.id}` : undefined}
          aria-controls={idPrefix ? `${idPrefix}-panel` : undefined}
          aria-selected={item.id === value}
          tabIndex={item.id === value ? 0 : -1}
          className={styles.tab}
          onClick={() => onChange(item.id)}
        >
          {item.label}
          {item.count !== undefined && <span className={styles.tabCount}>{item.count}</span>}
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
      {Icon && (
        <span className={styles.emptyIcon}>
          <Icon size={20} aria-hidden="true" />
        </span>
      )}
      <p className={styles.emptyTitle}>{title}</p>
      {children && <p>{children}</p>}
    </div>
  );
}

/** Wide tables scroll inside this wrapper, never the page. */
export function Table({
  children,
  label,
  id,
  stack,
}: {
  children: ReactNode;
  label: string;
  /** On the table itself, so a chart can point at it (aria-describedby). */
  id?: string;
  /** Phones: show each row as a block with labelled values instead of scrolling sideways. */
  stack?: boolean;
}) {
  const ref = useRef<HTMLTableElement>(null);
  useLayoutEffect(() => {
    const table = ref.current;
    if (!stack || !table?.tHead?.rows[0]) return;
    // Each cell carries its column's name, for the stacked layout's labels.
    const names = [...table.tHead.rows[0].cells].map((c) => c.textContent?.trim() ?? '');
    for (const body of table.tBodies) {
      for (const row of body.rows) {
        [...row.cells].forEach((cell, i) => {
          if (cell.tagName === 'TD') cell.dataset.label = names[i] ?? '';
        });
      }
    }
  });
  return (
    <div className={styles.tableWrap} role="region" aria-label={label} tabIndex={0}>
      <table id={id} ref={ref} className={cx(styles.table, stack && styles.stack)}>
        {children}
      </table>
    </div>
  );
}
