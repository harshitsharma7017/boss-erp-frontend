import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { thisWeekStart, addDays } from '../../lib/dates';
import { asRole, mockFetch, renderApp } from '../../test/render';

afterEach(() => vi.unstubAllGlobals());

describe('T1 My roster', () => {
  it('shows seven days and the total hours from the API, with no flags', async () => {
    const week = thisWeekStart();
    const days = Array.from({ length: 7 }, (_, i) => ({
      date: addDays(week, i),
      shiftCode: i === 6 ? 'OFF' : i === 2 ? null : 'MORNING',
      segments: i === 6 || i === 2 ? [] : [{ start: '06:00', end: '12:00' }],
      note: i === 0 ? 'Open the gym' : null,
    }));
    mockFetch({
      ...asRole('trainer'),
      [`GET /api/roster/me?week=${week}`]: () => ({
        body: { weekStart: week, days, minutes: 2190 },
      }),
    });
    renderApp('/trainer/roster');
    const list = await screen.findByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(7);
    expect(within(list).getByText('Open the gym')).toBeInTheDocument();
    expect(within(list).getByText('Unassigned')).toBeInTheDocument();
    expect(screen.getByText(/Total this week/)).toHaveTextContent('Total this week: 36.5 h');
    expect(screen.queryByText(/over 48|no weekly off|Short/i)).toBeNull();
  });
});
