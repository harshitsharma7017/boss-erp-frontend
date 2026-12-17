import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { todayIst } from '../../lib/dates';
import { mockFetch, renderWithProviders } from '../../test/render';
import { membership, payment, sent } from './financeTestKit';
import { PaymentSheet } from './PaymentSheet';

afterEach(() => vi.unstubAllGlobals());

const ok = { status: 201, body: { payment: payment(), membership: membership() } };

function open() {
  const onSaved = vi.fn();
  renderWithProviders(
    <PaymentSheet membership={membership()} onClose={() => {}} onSaved={onSaved} />,
  );
  return { onSaved };
}
const save = () => userEvent.click(screen.getByRole('button', { name: 'Record payment' }));

describe('PaymentSheet (FIN-05 UI)', () => {
  it('starts at the balance and sends paise, method, reference and date with a client id', async () => {
    const f = mockFetch({ 'POST /api/admin/memberships/ms1/payments': () => ok });
    const { onSaved } = open();
    const amount = screen.getByLabelText('Amount');
    expect(amount).toHaveValue('500');
    expect(screen.getByText('1 month: ₹500 still to pay.')).toBeInTheDocument();
    expect(screen.getByLabelText('Received on')).toHaveValue(todayIst());
    await userEvent.clear(amount);
    await userEvent.type(amount, '250.50');
    await userEvent.selectOptions(screen.getByLabelText('Method'), 'upi');
    await userEvent.type(screen.getByLabelText('Reference (optional)'), '123456789012');
    await save();
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(sent(f, 'POST', '/api/admin/memberships/ms1/payments')[0]).toEqual({
      clientId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      amountPaise: 25050,
      method: 'upi',
      reference: '123456789012',
      receivedOn: todayIst(),
    });
  });

  it('says what the reference field takes and refuses a UPI id before sending', async () => {
    const f = mockFetch({});
    open();
    expect(
      screen.getByText(
        'Transaction ID (UTR) or the last 4 digits. Not a UPI ID or a phone number.',
      ),
    ).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Reference (optional)'), 'aarav@upi');
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('not a UPI ID or a phone number');
    expect(sent(f, 'POST', '/api/admin/memberships/ms1/payments')).toHaveLength(0);
  });

  it('refuses more than the balance, naming the balance', async () => {
    const f = mockFetch({});
    open();
    const amount = screen.getByLabelText('Amount');
    await userEvent.clear(amount);
    await userEvent.type(amount, '501');
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('more than the balance of ₹500');
    expect(sent(f, 'POST', '/api/admin/memberships/ms1/payments')).toHaveLength(0);
  });

  it('shows the API overpayment error with the balance it reports', async () => {
    mockFetch({
      'POST /api/admin/memberships/ms1/payments': () => ({
        status: 409,
        body: { error: { code: 'overpayment', message: 'x', balancePaise: 20000 } },
      }),
    });
    open();
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('more than the balance of ₹200');
  });

  it('a retry after a failure keeps the client id', async () => {
    let calls = 0;
    const f = mockFetch({
      'POST /api/admin/memberships/ms1/payments': () =>
        ++calls === 1 ? { status: 500, body: { error: { message: 'x' } } } : ok,
    });
    const { onSaved } = open();
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    await save();
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const [a, b] = sent(f, 'POST', '/api/admin/memberships/ms1/payments');
    expect(a.clientId).toBe(b.clientId);
    expect(within(screen.getByRole('dialog')).queryByRole('alert')).toBeNull();
  });
});
