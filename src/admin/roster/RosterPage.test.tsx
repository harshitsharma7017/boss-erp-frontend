import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../test/render';
import { WEEK, rosterWeek } from '../../test/rosterFixtures';

afterEach(() => vi.unstubAllGlobals());

const roster = { [`GET /api/roster?week=${WEEK}`]: () => ({ body: rosterWeek() }) };

describe('A2 roster grid', () => {
  it('shows hours with danger, near-limit and cover text from the API', async () => {
    mockFetch({ ...asRole('owner'), ...roster });
    renderApp(`/admin/roster?week=${WEEK}`);
    const amit = (await screen.findByRole('rowheader', { name: 'Amit' })).closest('tr')!;
    expect(within(amit).getByText(/56 h/)).toBeInTheDocument();
    expect(within(amit).getByText('Over 48 h')).toBeInTheDocument();
    const neha = screen.getByRole('rowheader', { name: 'Neha' }).closest('tr')!;
    expect(within(neha).getByText('near 48 h')).toBeInTheDocument();
    const short = document.getElementById('cover-2026-12-08-MORNING')!;
    expect(short).toHaveTextContent('3 needed / 2 on floor');
    expect(short).toHaveTextContent('Short');
    const fine = document.getElementById('cover-2026-12-09-MORNING')!;
    expect(fine).not.toHaveTextContent('Short');
  });

  it('shows a gap as Unassigned with a text label', async () => {
    mockFetch({ ...asRole('owner'), ...roster });
    renderApp(`/admin/roster?week=${WEEK}`);
    await screen.findByRole('rowheader', { name: 'Rahul' });
    const gap = document.getElementById('cell-rahul-2026-12-08')!;
    expect(gap).toHaveTextContent('Unassigned');
    expect(document.getElementById('cell-amit-2026-12-07')).toHaveTextContent('Split');
  });

  it('admin sees the grid read-only', async () => {
    mockFetch({ ...asRole('admin'), ...roster });
    renderApp(`/admin/roster?week=${WEEK}`);
    await screen.findByRole('rowheader', { name: 'Amit' });
    expect(document.querySelectorAll('td button')).toHaveLength(0);
    expect(screen.getByText(/View only/)).toBeInTheDocument();
  });
});
