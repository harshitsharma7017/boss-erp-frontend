import type {
  HTMLAttributes,
  TableHTMLAttributes,
  ThHTMLAttributes,
  TdHTMLAttributes,
} from 'react';
import styles from './Table.module.css';

/** Data-table primitives: a bordered, horizontally scrollable wrapper plus styled th/td/tr. */
export function DataTable({
  className = '',
  wrapperClassName = '',
  ...rest
}: TableHTMLAttributes<HTMLTableElement> & { wrapperClassName?: string }) {
  return (
    <div
      className={`${styles.wrap} ${wrapperClassName}`}
      tabIndex={0}
      role="region"
      aria-label={rest['aria-label']}
    >
      <table className={`${styles.table} ${className}`} {...rest} />
    </div>
  );
}

export const Th = ({ className = '', ...rest }: ThHTMLAttributes<HTMLTableCellElement>) => (
  <th scope="col" className={`${styles.th} ${className}`} {...rest} />
);

export const Td = ({ className = '', ...rest }: TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={`${styles.td} ${className}`} {...rest} />
);

export const Tr = ({
  className = '',
  ...rest
}: HTMLAttributes<HTMLTableRowElement> & { className?: string }) => (
  <tr className={`${styles.tr} ${className}`} {...rest} />
);
