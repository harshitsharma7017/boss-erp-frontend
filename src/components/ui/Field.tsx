import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import styles from './Field.module.css';

export function SearchInput({
  label,
  className = '',
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={`${styles.search} ${className}`}>
      <Search size={16} aria-hidden="true" className={styles.searchIcon} />
      <input type="search" aria-label={label} placeholder={label} {...rest} />
    </label>
  );
}

/** Native select styled as a filter button (works with keyboard and touch pickers). */
export function Select({
  label,
  icon,
  children,
  className = '',
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; icon?: ReactNode }) {
  return (
    <label className={`${styles.select} ${className}`}>
      {icon}
      <select aria-label={label} {...rest}>
        {children}
      </select>
      <ChevronDown size={14} aria-hidden="true" className={styles.chevron} />
    </label>
  );
}
