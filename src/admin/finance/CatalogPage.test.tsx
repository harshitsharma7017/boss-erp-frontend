import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../../test/render';
import { authAs, catalog, renderFinance, sent, type Handlers } from './financeTestKit';

afterEach(() => vi.unstubAllGlobals());

const base = (role: 'owner' | 'admin', extra: Handlers = {}): Handlers => ({
  ...authAs(role),
  'GET /api/admin/catalog': () => ({ body: catalog() }),
  'GET /api/users': () => ({
    body: {
      users: [
        { id: 't1', firstName: 'Rahul', role: 'trainer', status: 'active' },
        { id: 't2', firstName: 'Neha', role: 'trainer', status: 'active' },
        { id: 't3', firstName: 'Gone', role: 'trainer', status: 'suspended' },
      ],
    },
  }),
  ...extra,
});

describe('Catalog (FIN-01 UI)', () => {
  it('lists plans with Indian-grouped fees and archived plans in words', async () => {
    mockFetch(base('owner'));
    renderFinance('/admin/catalog');
    const row = (await screen.findByRole('rowheader', { name: '12 months' })).closest('tr')!;
    expect(within(row).getByText('₹12,000')).toBeInTheDocument();
    expect(within(row).getByText('Gym')).toBeInTheDocument();
    const old = screen.getByRole('rowheader', { name: 'Old plan' }).closest('tr')!;
    expect(within(old).getByText('Archived')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Plans' })).toHaveAttribute('aria-selected', 'true');
  });

  it('admin reads the catalog but has no Add or Edit controls', async () => {
    mockFetch(base('admin'));
    renderFinance('/admin/catalog');
    expect(await screen.findByRole('rowheader', { name: '12 months' })).toBeInTheDocument();
    expect(screen.getByText('Only the owner can change plans and offers.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Add/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Edit/ })).toBeNull();
  });

  it('owner adds a plan: fee in rupees is sent in paise with a client id', async () => {
    const f = mockFetch(
      base('owner', {
        'POST /api/admin/plans': () => ({ status: 201, body: { plan: { id: 'new' } } }),
      }),
    );
    renderFinance('/admin/catalog');
    await userEvent.click(await screen.findByRole('button', { name: 'Add plan' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add plan' });
    await userEvent.selectOptions(within(sheet).getByLabelText('Mode'), 'm-pil');
    await userEvent.type(within(sheet).getByLabelText('Plan name'), 'Annual');
    await userEvent.clear(within(sheet).getByLabelText('Months'));
    await userEvent.type(within(sheet).getByLabelText('Months'), '12');
    await userEvent.type(within(sheet).getByLabelText('Fee'), '28,000.50');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/plans')).toHaveLength(1));
    expect(sent(f, 'POST', '/api/admin/plans')[0]).toEqual({
      clientId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      modeId: 'm-pil',
      name: 'Annual',
      durationMonths: 12,
      feePaise: 2800050,
    });
  });

  it('rejects a fee with three decimals before sending', async () => {
    const f = mockFetch(base('owner'));
    renderFinance('/admin/catalog');
    await userEvent.click(await screen.findByRole('button', { name: 'Add plan' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add plan' });
    await userEvent.type(within(sheet).getByLabelText('Plan name'), 'Odd');
    await userEvent.type(within(sheet).getByLabelText('Fee'), '10.123');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('up to 2 decimals');
    expect(sent(f, 'POST', '/api/admin/plans')).toHaveLength(0);
  });

  it('archives a plan with the Active box (no delete anywhere)', async () => {
    const f = mockFetch(
      base('owner', { 'PATCH /api/admin/plans/p-gym12': () => ({ body: { plan: {} } }) }),
    );
    renderFinance('/admin/catalog');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit 12 months' }));
    const sheet = await screen.findByRole('dialog', { name: 'Edit plan' });
    expect(within(sheet).getByLabelText('Mode')).toBeDisabled();
    await userEvent.click(within(sheet).getByLabelText('Active (untick to archive)'));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent(f, 'PATCH', '/api/admin/plans/p-gym12')).toHaveLength(1));
    expect(sent(f, 'PATCH', '/api/admin/plans/p-gym12')[0]).toMatchObject({ active: false });
    expect(screen.queryByRole('button', { name: /delete/i })).toBeNull();
  });

  it('shows the API error for a duplicate name', async () => {
    mockFetch(
      base('owner', {
        'POST /api/admin/modes': () => ({
          status: 409,
          body: { error: { code: 'name_taken', message: 'x' } },
        }),
      }),
    );
    renderFinance('/admin/catalog?tab=modes');
    await userEvent.click(await screen.findByRole('button', { name: 'Add mode' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add mode' });
    await userEvent.type(within(sheet).getByLabelText('Mode name'), 'Gym');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('already used');
  });

  it('a mode keeps its default plan and batch, limited to its own', async () => {
    const f = mockFetch(
      base('owner', { 'PATCH /api/admin/modes/m-gym': () => ({ body: { mode: {} } }) }),
    );
    renderFinance('/admin/catalog?tab=modes');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Gym' }));
    const sheet = await screen.findByRole('dialog', { name: 'Edit mode' });
    const plan = within(sheet).getByLabelText('Default plan');
    // Pilates plans are not offered for Gym; the archived plan is hidden unless already chosen.
    expect(within(plan).queryByRole('option', { name: '3 months' })).toBeNull();
    expect(within(plan).queryByRole('option', { name: 'Old plan' })).toBeNull();
    await userEvent.selectOptions(plan, 'p-gym12');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent(f, 'PATCH', '/api/admin/modes/m-gym')).toHaveLength(1));
    expect(sent(f, 'PATCH', '/api/admin/modes/m-gym')[0]).toMatchObject({
      defaultPlanId: 'p-gym12',
      defaultBatchId: 'b-gym-am',
    });
  });

  it('adds a batch with days, a slot, an active trainer and capacity', async () => {
    const f = mockFetch(
      base('owner', { 'POST /api/admin/batches': () => ({ status: 201, body: { batch: {} } }) }),
    );
    renderFinance('/admin/catalog?tab=batches');
    expect(await screen.findByText('Rahul')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add batch' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add batch' });
    await userEvent.type(within(sheet).getByLabelText('Batch name'), 'Late floor');
    fireEvent.change(within(sheet).getByLabelText('Starts'), { target: { value: '19:00' } });
    fireEvent.change(within(sheet).getByLabelText('Ends'), { target: { value: '21:30' } });
    await within(sheet).findByRole('option', { name: 'Neha' });
    expect(within(sheet).queryByRole('option', { name: 'Gone' })).toBeNull();
    await userEvent.selectOptions(within(sheet).getByLabelText('Trainer'), 't2');
    await userEvent.click(within(sheet).getByLabelText('Sun'));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/batches')).toHaveLength(1));
    expect(sent(f, 'POST', '/api/admin/batches')[0]).toMatchObject({
      modeId: 'm-gym',
      name: 'Late floor',
      days: [1, 2, 3, 4, 5, 6, 7],
      startTime: '19:00',
      endTime: '21:30',
      trainerId: 't2',
      capacity: 20,
    });
  });

  it('an end time before the start is refused', async () => {
    const f = mockFetch(base('owner'));
    renderFinance('/admin/catalog?tab=batches');
    await userEvent.click(await screen.findByRole('button', { name: 'Add batch' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add batch' });
    await userEvent.type(within(sheet).getByLabelText('Batch name'), 'Bad');
    fireEvent.change(within(sheet).getByLabelText('Ends'), { target: { value: '05:00' } });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('30-minute steps');
    expect(sent(f, 'POST', '/api/admin/batches')).toHaveLength(0);
  });

  it('adds a flat offer in paise and a percent offer is limited to 100', async () => {
    const f = mockFetch(
      base('owner', { 'POST /api/admin/offers': () => ({ status: 201, body: { offer: {} } }) }),
    );
    renderFinance('/admin/catalog?tab=offers');
    expect(await screen.findByText('10% off')).toBeInTheDocument();
    expect(screen.getByText('₹500 off')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add offer' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add offer' });
    await userEvent.type(within(sheet).getByLabelText('Offer name'), 'Diwali');
    fireEvent.change(within(sheet).getByLabelText('Valid from'), {
      target: { value: '2026-11-01' },
    });
    fireEvent.change(within(sheet).getByLabelText('Valid until'), {
      target: { value: '2026-11-15' },
    });
    await userEvent.type(within(sheet).getByLabelText('Percent'), '150');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('1 to 100');
    await userEvent.selectOptions(within(sheet).getByLabelText('Type'), 'flat');
    await userEvent.type(within(sheet).getByLabelText('Amount off'), '300');
    await userEvent.click(within(sheet).getByLabelText('Gym · 12 months'));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/offers')).toHaveLength(1));
    expect(sent(f, 'POST', '/api/admin/offers')[0]).toMatchObject({
      name: 'Diwali',
      kind: 'flat',
      value: 30000,
      validFrom: '2026-11-01',
      validTo: '2026-11-15',
      planIds: ['p-gym12'],
    });
  });
});
