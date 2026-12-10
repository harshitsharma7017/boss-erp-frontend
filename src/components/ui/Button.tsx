import type { ButtonHTMLAttributes, ComponentType, Ref } from 'react';
import { Link } from 'react-router';
import type { LucideProps } from 'lucide-react';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Icon = ComponentType<LucideProps>;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  icon?: Icon;
  /** Renders a router link styled as a button. */
  to?: string;
}

/** Primary / secondary / danger / ghost, optionally with a leading Lucide icon. */
export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  to,
  children,
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  const cls = `${styles.button} ${styles[variant]} ${styles[size]} ${className}`;
  const content = (
    <>
      {Icon && <Icon size={16} aria-hidden="true" />}
      {children}
    </>
  );
  if (to !== undefined) {
    return (
      <Link to={to} className={cls} aria-label={rest['aria-label']} onClick={rest.onClick as never}>
        {content}
      </Link>
    );
  }
  return (
    <button type={type} className={cls} {...rest}>
      {content}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  icon: Icon;
  /** Required: icon-only buttons need an accessible name. */
  label: string;
}

export function IconButton({
  icon: Icon,
  label,
  className = '',
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`${styles.icon} ${className}`}
      {...rest}
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}
