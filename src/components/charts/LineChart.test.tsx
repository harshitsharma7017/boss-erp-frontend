import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LineChart, type LinePoint } from './LineChart';
import { lineScale } from './scale';

const points: LinePoint[] = [82.4, 81.9, 81.2, 80.6, 79.9, 79.1].map((value, i) => ({
  key: `p${i}`,
  label: `${i + 1} Dec`,
  title: `${i + 1} December`,
  value,
}));
const format = (v: number) => `${v} kg`;

describe('LineChart', () => {
  it('is an image with a spoken summary, a dot per point and the same figures in a table', () => {
    const { container } = render(
      <LineChart
        label="Weight, 82.4 kg to 79.1 kg"
        points={points}
        valueHeader="Weight"
        firstHeader="Date"
        formatValue={format}
      />,
    );
    expect(screen.getByRole('img', { name: 'Weight, 82.4 kg to 79.1 kg' })).toBeInTheDocument();
    expect(container.querySelectorAll('circle')).toHaveLength(6);
    const table = screen.getByRole('table', { hidden: true });
    expect(within(table).getAllByRole('row', { hidden: true })).toHaveLength(7);
    expect(within(table).getByText('79.1 kg')).toBeInTheDocument();
  });

  it('draws one point without a line, and prints the latest value', () => {
    const { container } = render(
      <LineChart
        label="One weight"
        points={points.slice(0, 1)}
        valueHeader="Weight"
        firstHeader="Date"
        formatValue={format}
      />,
    );
    expect(container.querySelectorAll('circle')).toHaveLength(1);
    expect(container.querySelector('path')).toBeNull();
    expect([...container.querySelectorAll('svg > text')].at(-1)).toHaveTextContent('82.4 kg');
  });
});

describe('lineScale', () => {
  it('pads the range, need not include zero and has ticks from min to max', () => {
    const s = lineScale([79.1, 82.4]);
    expect(s.min).toBeLessThanOrEqual(79.1);
    expect(s.max).toBeGreaterThanOrEqual(82.4);
    expect(s.min).toBeGreaterThan(0);
    expect(s.ticks[0]).toBe(s.min);
    expect(s.ticks.at(-1)).toBe(s.max);
  });

  it('gives a flat series a range', () => {
    const s = lineScale([80, 80]);
    expect(s.max).toBeGreaterThan(s.min);
  });
});
