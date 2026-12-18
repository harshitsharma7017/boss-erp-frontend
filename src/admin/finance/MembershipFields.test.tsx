import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@contract';
import { mockFetch, renderWithProviders } from '../../test/render';
import { catalog } from './financeTestKit';
import { MembershipFields } from './MembershipFields';
import { useMembershipForm } from './membershipForm';

afterEach(() => vi.unstubAllGlobals());

const users = {
  'GET /api/users': () => ({
    body: {
      users: [
        { id: 't1', firstName: 'Rahul', role: 'trainer', status: 'active' },
        { id: 't2', firstName: 'Neha', role: 'trainer', status: 'active' },
        { id: 't9', firstName: 'Amit', role: 'trainer', status: 'active' },
      ],
    },
  }),
};

function Harness({ cat, optional }: { cat: Catalog; optional?: boolean }) {
  const form = useMembershipForm(cat, { startDate: '2027-01-05', optional });
  return <MembershipFields form={form} catalog={cat} optional={optional} idPrefix="t" />;
}

const field = (name: string) => screen.getByLabelText(name) as HTMLSelectElement;
const selected = (name: string) => {
  const s = field(name);
  return within(s).getByRole('option', { selected: true }).textContent;
};

describe('MembershipFields (FIN-02 UI)', () => {
  it('starts on the first mode with its plan, batch, trainer and fee filled in', async () => {
    mockFetch(users);
    renderWithProviders(<Harness cat={catalog()} />);
    await screen.findByRole('option', { name: 'Neha' });
    expect(selected('Mode')).toBe('Gym');
    expect(selected('Plan')).toBe('1 month · ₹1,500');
    expect(selected('Batch')).toBe('Morning floor · 06:00–10:00');
    expect(selected('Trainer')).toBe('Rahul');
    expect(screen.getByLabelText('Starts on')).toHaveValue('2027-01-05');
    const price = screen.getByRole('group', { name: 'Price' });
    expect(price).toHaveTextContent('₹1,500');
    // The terms and values sit in a real list (axe: dlitem), under the labelled group.
    expect(price.querySelectorAll('dl > div > dt').length).toBeGreaterThan(0);
    expect(price.querySelectorAll('dl > div > dd').length).toBeGreaterThan(0);
  });

  it('choosing Pilates fills in the Pilates plan, batch, trainer and fee; each stays editable', async () => {
    mockFetch(users);
    renderWithProviders(<Harness cat={catalog()} />);
    await screen.findByRole('option', { name: 'Neha' });
    await userEvent.selectOptions(field('Mode'), 'm-pil');
    expect(selected('Plan')).toBe('3 months · ₹8,000');
    expect(selected('Batch')).toBe('Pilates 7 AM · 07:00–08:00');
    expect(selected('Trainer')).toBe('Neha');
    expect(screen.getByLabelText('Price')).toHaveTextContent('₹8,000');
    // Plans and batches of the other mode are not offered.
    expect(within(field('Plan')).queryByRole('option', { name: /12 months/ })).toBeNull();
    expect(within(field('Batch')).queryByRole('option', { name: /Morning floor/ })).toBeNull();
    // Edit the trainer, then the batch (which brings its own trainer, still editable).
    await userEvent.selectOptions(field('Trainer'), 't9');
    expect(selected('Trainer')).toBe('Amit');
    await userEvent.selectOptions(field('Batch'), '');
    expect(selected('Batch')).toBe('No batch');
    expect(selected('Trainer')).toBe('Amit');
  });

  it('an offer shows its discount; a plan it does not cover drops it', async () => {
    mockFetch(users);
    renderWithProviders(<Harness cat={catalog()} />);
    await screen.findByRole('option', { name: 'Neha' });
    // New Year is for every plan; Flat 500 is only for Gym 12 months.
    expect(within(field('Offer')).queryByRole('option', { name: /Flat 500/ })).toBeNull();
    await userEvent.selectOptions(field('Offer'), 'o-ny');
    let price = screen.getByLabelText('Price');
    expect(price).toHaveTextContent('Fee₹1,500');
    expect(price).toHaveTextContent('Offer discount−₹150');
    expect(price).toHaveTextContent('Price to pay₹1,350');

    await userEvent.selectOptions(field('Plan'), 'p-gym12');
    await userEvent.selectOptions(field('Offer'), 'o-flat');
    price = screen.getByLabelText('Price');
    expect(price).toHaveTextContent('Offer discount−₹500');
    expect(price).toHaveTextContent('Price to pay₹11,500');

    // Back to a plan the flat offer does not cover: it is dropped.
    await userEvent.selectOptions(field('Plan'), 'p-gym1');
    expect(selected('Offer')).toBe('No offer');
    expect(screen.getByLabelText('Price')).toHaveTextContent('Price to pay₹1,500');
  });

  it('a full batch says so in words', async () => {
    const cat = catalog();
    cat.batches[1] = { ...cat.batches[1]!, enrolled: 12 };
    mockFetch(users);
    renderWithProviders(<Harness cat={cat} />);
    await screen.findByRole('option', { name: 'Neha' });
    await userEvent.selectOptions(field('Mode'), 'm-pil');
    expect(selected('Batch')).toBe('Pilates 7 AM · 07:00–08:00 · full');
  });

  it('with no membership chosen it shows only the mode select', async () => {
    mockFetch(users);
    renderWithProviders(<Harness cat={catalog()} optional />);
    expect(selected('Mode')).toBe('No membership yet');
    expect(screen.queryByLabelText('Plan')).toBeNull();
    await userEvent.selectOptions(field('Mode'), 'm-gym');
    expect(selected('Plan')).toBe('1 month · ₹1,500');
  });
});
