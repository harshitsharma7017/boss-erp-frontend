import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import type { CoverBlock, CoverCell } from '@contract';
import styles from './Roster.module.css';

/** The API says whether the cell is short; this only renders its numbers. */
export function CoverPill({ cell }: { cell: CoverCell }) {
  const { t } = useTranslation();
  return (
    <span className={`${styles.pill} ${cell.short ? styles.short : ''}`}>
      {t('roster.cover.label', { required: cell.required, onFloor: cell.onFloor })}
      {cell.short && (
        <strong className={styles.shortText}>
          <AlertTriangle size={12} aria-hidden="true" />
          {t('roster.cover.short')}
        </strong>
      )}
    </span>
  );
}

export function CoverRow({
  block,
  dates,
  cover,
  today,
}: {
  block: CoverBlock;
  dates: string[];
  cover: CoverCell[];
  today?: string;
}) {
  const { t } = useTranslation();
  return (
    <tr>
      <th scope="row" className={styles.rowHead}>
        {t('roster.cover.title')}: {t(`roster.cover.${block}`)}
      </th>
      {dates.map((date) => {
        const cell = cover.find((c) => c.date === date && c.block === block);
        return (
          <td
            key={date}
            id={`cover-${date}-${block}`}
            tabIndex={-1}
            className={`${styles.coverTd} ${date === today ? styles.todayCol : ''}`}
          >
            {cell && <CoverPill cell={cell} />}
          </td>
        );
      })}
      <td />
    </tr>
  );
}
