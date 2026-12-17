import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TrainerClients } from '@contract';
import { mockFetch } from '../../test/render';
import { authAs, renderFinance, sent, trainerLoad, type Handlers } from './financeTestKit';

afterEach(() => vi.unstubAllGlobals());

const base = (role: 'owner' | 'admin', extra: Handlers = {}): Handlers => ({
  ...authAs(role),
  'GET /api/admin/trainers/load': () => ({ body: trainerLoad() }),
  ...extra,
});

describe('Trainer load (ANA-02 UI)', () => {
  it('shows clients against the limit with Over limit in words, and the Add trainer prompt', async () => {
    mockFetch(base('admin'));
    renderFinance('/admin/trainers');
    const rahul = (await screen.findByRole('link', { name: 'Rahul' })).closest('tr')!;
    expect(rahul).toHaveTextContent('27');
    expect(rahul).toHaveTextContent('25');
    expect(within(rahul).getByText('Over limit')).toBeInTheDocument();
    const neha = screen.getByRole('link', { name: 'Neha' }).closest('tr')!;
    expect(within(neha).getByText('Within limit')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Rahul' })).toHaveAttribute(
      'href',
      '/admin/trainers/t1',
    );
    expect(
      screen.getByText('Rahul has 27 clients (limit 25). Add a trainer or move clients.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add trainer' })).toHaveAttribute(
      'href',
      '/admin/users?add=trainer',
    );
  });

  it('shows no prompt when nobody is over', async () => {
    mockFetch(
      base('owner', {
        'GET /api/admin/trainers/load': () => ({
          body: trainerLoad({
            anyOver: false,
            trainers: trainerLoad().trainers.map((x) => ({ ...x, clients: 3, over: false })),
          }),
        }),
      }),
    );
    renderFinance('/admin/trainers');
    await screen.findByRole('link', { name: 'Rahul' });
    expect(screen.queryByRole('link', { name: 'Add trainer' })).toBeNull();
    expect(screen.queryByText('Over limit')).toBeNull();
  });

  it('the owner changes the limit; invalid values are refused before sending', async () => {
    const f = mockFetch(
      base('owner', {
        'PATCH /api/admin/business-settings': () => ({ body: { trainerClientLimit: 30 } }),
      }),
    );
    renderFinance('/admin/trainers');
    const input = await screen.findByLabelText('Most clients per trainer');
    expect(input).toHaveValue(25);
    await userEvent.clear(input);
    await userEvent.type(input, '0');
    await userEvent.click(screen.getByRole('button', { name: 'Save limit' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('from 1 to 500');
    expect(sent(f, 'PATCH', '/api/admin/business-settings')).toHaveLength(0);
    await userEvent.clear(input);
    await userEvent.type(input, '30');
    await userEvent.click(screen.getByRole('button', { name: 'Save limit' }));
    await waitFor(() =>
      expect(sent(f, 'PATCH', '/api/admin/business-settings')).toEqual([
        { trainerClientLimit: 30 },
      ]),
    );
  });

  it('admin only reads the limit', async () => {
    mockFetch(base('admin'));
    renderFinance('/admin/trainers');
    expect(await screen.findByText(/Each trainer can have up to 25 clients/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Most clients per trainer')).toBeNull();
  });
});

const clients: TrainerClients = {
  current: [
    {
      member: { id: 'u1', firstName: 'Aarav' },
      plan: { name: '1 month', modeName: 'Gym' },
      batchLabel: 'Morning floor 06:00-10:00',
      startDate: '2026-12-10',
      endDate: '2027-01-09',
      state: 'active',
      renewal: 'due',
    },
  ],
  past: [
    {
      member: { id: 'u2', firstName: 'Meera' },
      plan: { name: '3 months', modeName: 'Gym' },
      batchLabel: null,
      startDate: '2026-08-01',
      endDate: '2026-10-31',
      state: 'expired',
      renewal: null,
      from: '2026-08-01',
      to: '2026-09-15',
      reason: 'reassigned',
    },
  ],
};

describe('Trainer clients (ANA-01 UI)', () => {
  it('lists current and past clients with from and to, and no money or phone', async () => {
    mockFetch(base('owner', { 'GET /api/admin/trainers/t1/clients': () => ({ body: clients }) }));
    renderFinance('/admin/trainers/t1');
    const current = await screen.findByRole('region', { name: 'Current client (1)' });
    expect(within(current).getByRole('link', { name: 'Aarav' })).toHaveAttribute(
      'href',
      '/admin/members/u1',
    );
    expect(within(current).getByText('Due')).toBeInTheDocument();
    expect(within(current).getByText('Gym · 1 month')).toBeInTheDocument();
    const past = screen.getByRole('region', { name: 'Past client (1)' });
    expect(within(past).getByText('Meera')).toBeInTheDocument();
    expect(within(past).getByText('Changed')).toBeInTheDocument();
    expect(within(past).getByText(/Sat 1 Aug – Tue 15 Sep/)).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Clients of Rahul' }),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/₹/);
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
  });

  it('says so when a trainer has no clients', async () => {
    mockFetch(
      base('owner', {
        'GET /api/admin/trainers/t2/clients': () => ({ body: { current: [], past: [] } }),
      }),
    );
    renderFinance('/admin/trainers/t2');
    expect(await screen.findByText('No current clients')).toBeInTheDocument();
    expect(screen.getByText('No past clients')).toBeInTheDocument();
  });
});
