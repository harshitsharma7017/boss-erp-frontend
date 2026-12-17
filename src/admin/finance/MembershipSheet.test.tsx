import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { todayIst } from '../../lib/dates';
import { mockFetch, renderWithProviders } from '../../test/render';
import { catalog, membership, sent, type Handlers } from './financeTestKit';
import { MembershipSheet, type MembershipSheetProps } from './MembershipSheet';

afterEach(() => vi.unstubAllGlobals());

const handlers = (extra: Handlers = {}): Handlers => ({
  'GET /api/admin/catalog': () => ({ body: catalog() }),
  'GET /api/users': () => ({
    body: { users: [{ id: 't1', firstName: 'Rahul', role: 'trainer', status: 'active' }] },
  }),
  ...extra,
});
const saved = { body: { membership: membership(), warnings: [] } };

function open(props: Partial<MembershipSheetProps> = {}) {
  const onSaved = vi.fn();
  const onClose = vi.fn();
  renderWithProviders(
    <MembershipSheet
      member={{ id: 'u1', firstName: 'Aarav' }}
      suggestedStart="2027-01-10"
      onClose={onClose}
      onSaved={onSaved}
      {...props}
    />,
  );
  return { onSaved, onClose };
}

describe('MembershipSheet', () => {
  it('sells the preset membership with a client id and the suggested start (FIN-04 UI)', async () => {
    const f = mockFetch(
      handlers({ 'POST /api/admin/memberships': () => ({ status: 201, ...saved }) }),
    );
    const { onSaved } = open();
    const sheet = await screen.findByRole('dialog', { name: 'Start membership for Aarav' });
    expect(within(sheet).getByLabelText('Starts on')).toHaveValue('2027-01-10');
    await within(sheet).findByRole('option', { name: 'Rahul' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save membership' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(sent(f, 'POST', '/api/admin/memberships')[0]).toEqual({
      clientId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      memberId: 'u1',
      planId: 'p-gym1',
      batchId: 'b-gym-am',
      trainerId: 't1',
      offerId: null,
      startDate: '2027-01-10',
    });
  });

  it('a retry after an error reuses the same client id and shows the error copy', async () => {
    let calls = 0;
    const f = mockFetch(
      handlers({
        'POST /api/admin/memberships': () =>
          ++calls === 1
            ? { status: 409, body: { error: { code: 'batch_full', message: 'x' } } }
            : { status: 201, ...saved },
      }),
    );
    const { onSaved } = open();
    const sheet = await screen.findByRole('dialog', { name: 'Start membership for Aarav' });
    await within(sheet).findByRole('option', { name: 'Rahul' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save membership' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('That batch is full');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save membership' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const [a, b] = sent(f, 'POST', '/api/admin/memberships');
    expect(a.clientId).toBe(b.clientId);
  });

  it('renewing names the membership it renews and starts on the suggested date', async () => {
    const f = mockFetch(
      handlers({ 'POST /api/admin/memberships': () => ({ status: 201, ...saved }) }),
    );
    const { onSaved } = open({ renewFrom: membership({ id: 'ms-old' }) });
    const sheet = await screen.findByRole('dialog', { name: 'Renew membership for Aarav' });
    await within(sheet).findByRole('option', { name: 'Rahul' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save membership' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(sent(f, 'POST', '/api/admin/memberships')[0]).toMatchObject({
      previousMembershipId: 'ms-old',
      planId: 'p-gym1',
      startDate: '2027-01-10',
    });
  });

  it('records an existing membership: migrated, no offer, prior paid in paise (FIN-09 UI)', async () => {
    const f = mockFetch(
      handlers({ 'POST /api/admin/memberships': () => ({ status: 201, ...saved }) }),
    );
    const { onSaved } = open({ existing: true });
    const sheet = await screen.findByRole('dialog', {
      name: 'Record existing membership for Aarav',
    });
    expect(within(sheet).queryByLabelText('Offer')).toBeNull();
    expect(within(sheet).getByLabelText('Starts on')).toHaveValue(todayIst());
    await userEvent.type(
      within(sheet).getByLabelText('Already paid before this app (optional)'),
      '500',
    );
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save existing membership' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(sent(f, 'POST', '/api/admin/memberships')[0]).toMatchObject({
      source: 'migrated',
      soldOn: todayIst(),
      startDate: todayIst(),
      priorPaidPaise: 50000,
      offerId: null,
    });
  });
});
