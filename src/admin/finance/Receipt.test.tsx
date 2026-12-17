import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Receipt } from '@contract';
import { mockFetch, renderWithProviders } from '../../test/render';
import { ReceiptPage } from './ReceiptPage';
import { VoidSheet } from './VoidSheet';

afterEach(() => vi.unstubAllGlobals());

const receipt = (over: Partial<Receipt> = {}): Receipt => ({
  receiptNo: 'BOSS/2026-27/000001',
  receivedOn: '2026-12-10',
  amountPaise: 100000,
  method: 'upi',
  reference: '123456789012',
  member: { firstName: 'Aarav' },
  plan: { name: '1 month', modeName: 'Gym' },
  period: { startDate: '2026-12-10', endDate: '2027-01-09' },
  pricePaise: 150000,
  paidToDatePaise: 100000,
  balancePaise: 50000,
  recordedBy: { firstName: 'Priya' },
  voided: false,
  ...over,
});

function renderReceipt(r: Receipt) {
  mockFetch({ 'GET /api/admin/payments/pay1/receipt': () => ({ body: r }) });
  renderWithProviders(
    <Routes>
      <Route path="/admin/payments/:id/receipt" element={<ReceiptPage />} />
    </Routes>,
    '/admin/payments/pay1/receipt',
  );
}

describe('Receipt (FIN-05, FIN-06 UI)', () => {
  it('shows the number, amounts and a Print button, and no tax invoice wording', async () => {
    renderReceipt(receipt());
    const article = await screen.findByRole('article', { name: 'Payment receipt' });
    expect(within(article).getByText('BOSS/2026-27/000001')).toBeInTheDocument();
    expect(within(article).getAllByText('₹1,000')).toHaveLength(2); // amount received, paid so far
    expect(within(article).getByText('₹500')).toBeInTheDocument();
    expect(within(article).getByText('Gym · 1 month')).toBeInTheDocument();
    expect(within(article).queryByText('VOID')).toBeNull();
    expect(screen.queryByText(/tax invoice/i)).toBeNull();
    const print = vi.fn();
    vi.stubGlobal('print', print);
    await userEvent.click(screen.getByRole('button', { name: 'Print receipt' }));
    expect(print).toHaveBeenCalledOnce();
  });

  it('a voided receipt says VOID and keeps its number', async () => {
    renderReceipt(receipt({ voided: true }));
    expect(await screen.findByText('VOID')).toBeInTheDocument();
    expect(screen.getByText('BOSS/2026-27/000001')).toBeInTheDocument();
  });
});

describe('VoidSheet (FIN-06 UI)', () => {
  it('needs a reason, then passes it trimmed', async () => {
    const onVoid = vi.fn();
    renderWithProviders(
      <VoidSheet
        title="Void payment"
        intro="Void it."
        pending={false}
        onClose={() => {}}
        onVoid={onVoid}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Void' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a reason');
    expect(onVoid).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('Reason'), '  Typed twice ');
    await userEvent.click(screen.getByRole('button', { name: 'Void' }));
    expect(onVoid).toHaveBeenCalledWith('Typed twice');
  });

  it('shows the API error, such as payments to void first', async () => {
    renderWithProviders(
      <VoidSheet
        title="Void membership"
        intro="x"
        pending={false}
        error={Object.assign(new Error('x'), {})}
        onClose={() => {}}
        onVoid={() => {}}
      />,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
  });
});
