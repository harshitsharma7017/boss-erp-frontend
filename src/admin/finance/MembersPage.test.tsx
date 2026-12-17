import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../../test/render';
import { authAs, memberRow, membership, renderFinance, type Handlers } from './financeTestKit';

afterEach(() => vi.unstubAllGlobals());

const rows = [
  memberRow(),
  memberRow({
    member: { id: 'u2', firstName: 'Meera' },
    current: membership({
      id: 'ms2',
      member: { id: 'u2', firstName: 'Meera' },
      state: 'expired',
      renewal: 'overdue',
      daysLeft: -4,
      paidPaise: 150000,
      balancePaise: 0,
      trainer: null,
    }),
    balancePaise: 0,
  }),
  memberRow({ member: { id: 'u3', firstName: 'Ishaan' }, current: null, balancePaise: 0 }),
];
const page = (members = rows, nextCursor: string | null = null) => ({
  body: { members, nextCursor },
});
const base = (extra: Handlers = {}): Handlers => ({
  ...authAs('admin'),
  'GET /api/users': () => ({
    body: { users: [{ id: 't1', firstName: 'Rahul', role: 'trainer', status: 'active' }] },
  }),
  'GET /api/admin/members?view=all': () => page(),
  ...extra,
});
const urls = (f: ReturnType<typeof mockFetch>) => f.mock.calls.map(([u]) => String(u));

describe('Members console (FIN-07 UI)', () => {
  it('lists members with plan, end, trainer and states in words, and no phone numbers', async () => {
    const f = mockFetch(base());
    renderFinance('/admin/members');
    expect(await screen.findByRole('link', { name: 'Aarav' })).toHaveAttribute(
      'href',
      '/admin/members/u1',
    );
    expect(urls(f)).toContain('/api/admin/members?view=all');
    expect(screen.getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'true');
    const aarav = screen.getByRole('link', { name: 'Aarav' }).closest('tr')!;
    expect(within(aarav).getByText('Gym · 1 month')).toBeInTheDocument();
    expect(within(aarav).getByText('Active')).toBeInTheDocument();
    expect(within(aarav).getByText('Rahul')).toBeInTheDocument();
    expect(within(aarav).getByText('23 days left')).toBeInTheDocument();
    expect(within(aarav).getByText('Owes ₹500')).toBeInTheDocument();
    const meera = screen.getByRole('link', { name: 'Meera' }).closest('tr')!;
    expect(within(meera).getByText('Overdue')).toBeInTheDocument();
    expect(within(meera).getByText('Ended 4 days ago')).toBeInTheDocument();
    expect(within(meera).queryByText(/Owes/)).toBeNull();
    const ishaan = screen.getByRole('link', { name: 'Ishaan' }).closest('tr')!;
    expect(within(ishaan).getByText('No membership')).toBeInTheDocument();
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
    expect(screen.getByRole('link', { name: 'Add member' })).toHaveAttribute(
      'href',
      '/admin/users?add=member',
    );
  });

  it('on a phone shows cards with the same words', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('max-width: 767px'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    mockFetch(base());
    renderFinance('/admin/members');
    expect(await screen.findByRole('link', { name: 'Meera' })).toBeInTheDocument();
    expect(document.querySelector('table')).toBeNull();
    const list = within(screen.getByRole('tabpanel'));
    expect(list.getByText('Overdue')).toBeInTheDocument();
    expect(list.getByText('Owes ₹500')).toBeInTheDocument();
  });

  it('?view, ?q and ?trainer set the tab and the request; tabs write ?view', async () => {
    const f = mockFetch(
      base({
        'GET /api/admin/members?view=due&q=aa&trainerId=t1': () => page([rows[0]!]),
        'GET /api/admin/members?view=dues&q=aa&trainerId=t1': () => page([rows[1]!]),
        'GET /api/admin/members?view=dues&q=aa': () => page([rows[1]!]),
      }),
    );
    renderFinance('/admin/members?view=due&q=aa&trainer=t1');
    expect(await screen.findByRole('link', { name: 'Aarav' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Due' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('searchbox', { name: 'Search name or mobile' })).toHaveValue('aa');
    expect(urls(f)).toContain('/api/admin/members?view=due&q=aa&trainerId=t1');
    expect(await screen.findByText('Trainer: Rahul')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Dues' }));
    expect(await screen.findByRole('link', { name: 'Meera' })).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('view=dues');

    await userEvent.click(screen.getByRole('button', { name: 'Show all trainers' }));
    await waitFor(() => expect(screen.getByTestId('where')).not.toHaveTextContent('trainer='));
    expect(urls(f)).toContain('/api/admin/members?view=dues&q=aa');
  });

  it('does not send a one-character search', async () => {
    const f = mockFetch(base());
    renderFinance('/admin/members?q=a');
    await screen.findByRole('link', { name: 'Aarav' });
    expect(urls(f).filter((u) => u.includes('members?'))).toEqual(['/api/admin/members?view=all']);
  });

  it('loads the next page with the cursor', async () => {
    const f = mockFetch(
      base({
        'GET /api/admin/members?view=all': () => page([rows[0]!], 'c1'),
        'GET /api/admin/members?view=all&cursor=c1': () => page([rows[1]!]),
      }),
    );
    renderFinance('/admin/members');
    await screen.findByRole('link', { name: 'Aarav' });
    await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByRole('link', { name: 'Meera' })).toBeInTheDocument();
    expect(urls(f)).toContain('/api/admin/members?view=all&cursor=c1');
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('says so when a view is empty', async () => {
    mockFetch(base({ 'GET /api/admin/members?view=lapsed': () => page([]) }));
    renderFinance('/admin/members?view=lapsed');
    expect(await screen.findByText('Nobody has lapsed')).toBeInTheDocument();
  });
});
