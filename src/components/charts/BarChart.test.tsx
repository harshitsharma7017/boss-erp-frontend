import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatInr, formatInrAxis } from '../../lib/money';
import { BarChart, type BarSeries } from './BarChart';

const categories = [
  { key: '2026-10', label: 'Oct 26' },
  { key: '2026-11', label: 'Nov 26' },
  { key: '2026-12', label: 'Dec', title: 'Dec 26 so far', note: 'so far' },
];
const income: BarSeries = { id: 'in', name: 'Income', values: [0, 250000, 400000], tone: 'income' };
const expenses: BarSeries = {
  id: 'ex',
  name: 'Expenses',
  values: [9000000, 11000000, 8800000],
  tone: 'expense',
  hatch: true,
};
const profit: BarSeries = {
  id: 'pr',
  name: 'Profit',
  values: [-9000000, -10750000, -8400000],
  tone: 'income',
  lossBelowZero: true,
};

const props = {
  categories,
  formatValue: (p: number) => formatInr(p, 'en'),
  formatAxis: (p: number, max: number) => formatInrAxis(p, max, 'en'),
  tableCaption: 'Table',
  firstHeader: 'Month',
};

describe('BarChart', () => {
  it('is an image with the spoken summary, focusable so a wide chart can be scrolled by keyboard', () => {
    render(
      <BarChart
        {...props}
        label="Expenses beat income in every month."
        series={[income, expenses]}
      />,
    );
    const img = screen.getByRole('img', { name: 'Expenses beat income in every month.' });
    expect(img).toHaveAttribute('tabindex', '0');
    expect(img.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('has a legend for two series, and its own hidden table with every figure and the "so far" word', () => {
    render(<BarChart {...props} label="x" series={[income, expenses]} />);
    const legend = screen.getByRole('list');
    expect(within(legend).getByText('Income')).toBeInTheDocument();
    expect(within(legend).getByText('Expenses')).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(
      within(table).getByRole('row', { name: /Dec 26 so far.*₹4,000.*₹88,000/ }),
    ).toBeInTheDocument();
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Month', 'Income', 'Expenses']);
    expect(table).toHaveClass('sr-only');
  });

  it('draws losses below a zero line and says Loss in the legend and on the latest bar', () => {
    const { container } = render(
      <BarChart {...props} label="x" series={[profit]} lossName="Loss" labelLast />,
    );
    const zero = container.querySelector('line.baseline');
    const bars = [...container.querySelectorAll('path.loss')];
    expect(bars).toHaveLength(3);
    // The zero baseline is the top of the plot (nothing is above it) and every bar starts there.
    const y0 = Number(zero?.getAttribute('y1'));
    for (const bar of bars) expect(bar.getAttribute('d')).toMatch(new RegExp(`^M[\\d.]+,${y0}V`));
    expect(screen.getByRole('list')).toHaveTextContent('Loss');
    expect(container.querySelector('text.valueLabel')).toHaveTextContent('Loss ₹84K');
    // A negative value reads with its minus sign in the table too.
    expect(screen.getByRole('table')).toHaveTextContent('-₹1,07,500');
  });

  it('points at a visible table instead of rendering a second copy', () => {
    render(
      <>
        <BarChart {...props} label="x" series={[income]} tableId="fin-table" />
        <table id="fin-table">
          <caption>Months</caption>
        </table>
      </>,
    );
    expect(screen.getByRole('img')).toHaveAttribute('aria-describedby', 'fin-table');
    expect(screen.getAllByRole('table')).toHaveLength(1);
  });

  it('draws an empty range on a usable axis', () => {
    const empty: BarSeries = { ...income, values: [0, 0, 0] };
    const { container } = render(<BarChart {...props} label="x" series={[empty]} />);
    expect(container.querySelectorAll('path')).toHaveLength(0);
    expect(container.querySelectorAll('text.tick').length).toBeGreaterThan(1);
  });
});
