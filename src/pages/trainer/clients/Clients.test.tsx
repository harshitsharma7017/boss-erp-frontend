import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TrainerClients } from '@contract';
import { asRole, mockFetch, renderApp } from '../../../test/render';

afterEach(() => vi.unstubAllGlobals());

const clients: TrainerClients = {
  current: [
    {
      member: { id: 'u1', firstName: 'Aarav' },
      plan: { name: '3 months', modeName: 'Pilates' },
      batchLabel: 'Pilates 7 AM 07:00-08:00',
      startDate: '2026-12-01',
      endDate: '2027-02-28',
      state: 'active',
      renewal: null,
    },
  ],
  past: [
    {
      member: { id: 'u2', firstName: 'Diya' },
      plan: { name: '1 month', modeName: 'Gym' },
      batchLabel: null,
      startDate: '2026-10-01',
      endDate: '2026-10-31',
      state: 'expired',
      renewal: 'lapsed',
      from: '2026-10-01',
      to: '2026-11-15',
      reason: 'reassigned',
    },
  ],
};

describe('Trainer clients (ANA-03 UI)', () => {
  it('lists current and past clients with no price, balance, phone or email', async () => {
    const f = mockFetch({
      ...asRole('trainer'),
      'GET /api/trainer/clients': () => ({ body: clients }),
    });
    const { container } = renderAt();
    expect((await screen.findAllByText('Aarav')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Diya').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Pilates · 3 months').length).toBeGreaterThan(0);
    const text = container.querySelector('main')?.textContent ?? '';
    expect(text).toContain('Aarav');
    expect(text).not.toMatch(/₹|\+91|@|balance|price|owes|paid/i);
    expect(container.querySelector('a[href*="/members/"]')).toBeNull();
    expect(f.mock.calls.some(([u]) => String(u).includes('/admin/'))).toBe(false);
  });

  it('is empty-state friendly', async () => {
    mockFetch({
      ...asRole('trainer'),
      'GET /api/trainer/clients': () => ({ body: { current: [], past: [] } }),
    });
    renderAt();
    expect(await screen.findByText('No current clients')).toBeInTheDocument();
  });
});

function renderAt() {
  const r = renderApp('/trainer/clients');
  void r;
  return { container: document.body };
}
