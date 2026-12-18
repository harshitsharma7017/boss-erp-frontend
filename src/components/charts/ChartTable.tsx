import type { ReactNode } from 'react';
import { Table } from '../ui/ui';

export interface ChartTableRow {
  key: string;
  header: ReactNode;
  cells: ReactNode[];
}

/**
 * The data behind a chart as a real table: visually hidden next to the chart (`visible` shows it).
 * Pages that already show their own table for the same figures point the chart at it with `tableId`
 * instead and render no second copy.
 */
export function ChartTable({
  caption,
  firstHeader,
  headers,
  rows,
  visible,
}: {
  caption: string;
  firstHeader: string;
  headers: string[];
  rows: ChartTableRow[];
  visible?: boolean;
}) {
  const table = (
    <>
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{firstHeader}</th>
          {headers.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row">{r.header}</th>
            {r.cells.map((c, i) => (
              <td key={i}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </>
  );
  if (visible) return <Table label={caption}>{table}</Table>;
  return <table className="sr-only">{table}</table>;
}
