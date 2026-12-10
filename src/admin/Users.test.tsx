import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { thisWeekStart, todayIst } from '../lib/dates';
import { asRole, mockFetch, renderApp } from '../test/render';

afterEach(() => vi.unstubAllGlobals());

const row = (id: string, firstName: string, role: string, status = 'active') => ({
  id,
  firstName,
  email: `${firstName.toLowerCase()}@boss.local`,
  phone: firstName === 'Boss' ? null : '+919000000003',
  role,
  status,
  mustChangePassword: false,
  createdAt: '2026-12-10T00:00:00.000Z',
});
const users = [
  row('1', 'Boss', 'owner'),
  row('2', 'Priya', 'admin'),
  row('3', 'Rahul', 'trainer'),
  row('4', 'Aarav', 'member', 'suspended'),
];

describe('Users screen', () => {
  it('admin may only add trainer or member and cannot manage admin or owner rows', async () => {
    mockFetch({ ...asRole('admin'), 'GET /api/users': () => ({ body: { users } }) });
    renderApp('/admin/users');
    await userEvent.click(await screen.findByRole('button', { name: 'Add user' }));
    const roleSelect = await screen.findByLabelText('Role');
    expect(
      within(roleSelect)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Trainer', 'Member']);
    await screen.findByText('Rahul');
    const rows = screen.getAllByRole('row');
    const byName = (n: string) => rows.find((r) => within(r).queryByText(n))!;
    expect(within(byName('Boss')).queryByRole('button')).toBeNull();
    expect(within(byName('Priya')).queryByRole('button')).toBeNull();
    expect(within(byName('Rahul')).getByRole('button', { name: 'Reset password' })).toBeTruthy();
    expect(within(byName('Aarav')).getByRole('button', { name: 'Activate' })).toBeTruthy();
  });

  it('shows phones as tel links to the owner, and a dash when missing', async () => {
    mockFetch({ ...asRole('owner'), 'GET /api/users': () => ({ body: { users } }) });
    renderApp('/admin/users');
    const link = (await screen.findAllByRole('link', { name: '+91 90000 00003' }))[0]!;
    expect(link).toHaveAttribute('href', 'tel:+919000000003');
    const boss = screen.getAllByRole('row').find((r) => within(r).queryByText('Boss'))!;
    expect(within(boss).queryByRole('link', { name: /\+91/ })).toBeNull();
  });

  it('owner can also add an admin', async () => {
    mockFetch({ ...asRole('owner'), 'GET /api/users': () => ({ body: { users } }) });
    renderApp('/admin/users');
    await userEvent.click(await screen.findByRole('button', { name: 'Add user' }));
    const roleSelect = await screen.findByLabelText('Role');
    expect(within(roleSelect).getAllByRole('option')).toHaveLength(3);
  });

  it('creates a user and shows the temporary password once with a copy button', async () => {
    const fetchMock = mockFetch({
      ...asRole('owner'),
      'GET /api/users': () => ({ body: { users } }),
      'POST /api/users': () => ({
        status: 201,
        body: { user: row('9', 'Nia', 'member'), temporaryPassword: 'Abcdefghjk2345' },
      }),
    });
    const writeText = vi.fn(async () => {});
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderApp('/admin/users');
    await user.click(await screen.findByRole('button', { name: 'Add user' }));
    await user.type(await screen.findByLabelText('Email'), 'nia@boss.local');
    await user.type(screen.getByLabelText('First name'), 'Nia');
    // Phone is required: a short number is refused client side, nothing is posted.
    await user.type(screen.getByLabelText('Mobile number'), '12345');
    await user.click(screen.getByRole('button', { name: 'Create user' }));
    expect(await screen.findByText(/valid 10-digit/)).toBeTruthy();
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'POST')).toBe(false);
    await user.clear(screen.getByLabelText('Mobile number'));
    await user.type(screen.getByLabelText('Mobile number'), '9876543210');
    await user.click(screen.getByRole('button', { name: 'Create user' }));

    const reveal = await screen.findByRole('status');
    expect(within(reveal).getByText('Abcdefghjk2345')).toBeTruthy();
    expect(reveal).toHaveTextContent('Shown only once');
    const post = fetchMock.mock.calls.find(
      ([u, i]) => String(u).endsWith('/users') && i?.method === 'POST',
    )!;
    expect(JSON.parse(String(post[1]!.body))).toEqual({
      email: 'nia@boss.local',
      firstName: 'Nia',
      role: 'member',
      phone: '+919876543210',
    });

    await user.click(within(reveal).getByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith('Abcdefghjk2345');
    await user.click(within(reveal).getByRole('button', { name: 'Done' }));
    expect(screen.queryByText('Abcdefghjk2345')).toBeNull();
  });

  it('reset password shows the new temporary password', async () => {
    mockFetch({
      ...asRole('admin'),
      'GET /api/users': () => ({ body: { users } }),
      'POST /api/users/3/reset-password': () => ({ body: { temporaryPassword: 'ZzzzzYyyyy7777' } }),
    });
    const user = userEvent.setup();
    renderApp('/admin/users');
    await screen.findByText('Rahul');
    const rahul = screen.getAllByRole('row').find((r) => within(r).queryByText('Rahul'))!;
    await user.click(within(rahul).getByRole('button', { name: 'Reset password' }));
    await waitFor(() => expect(screen.getByText('ZzzzzYyyyy7777')).toBeTruthy());
  });
});

describe('G7 search and filters', () => {
  it('filters by name, role and status, and shows the real role for every row', async () => {
    mockFetch({ ...asRole('admin'), 'GET /api/users': () => ({ body: { users } }) });
    const user = userEvent.setup();
    renderApp('/admin/users');
    await screen.findByText('Rahul');
    await user.type(screen.getByRole('searchbox', { name: 'Search by name or email' }), 'aar');
    expect(screen.getByText('Aarav')).toBeInTheDocument();
    expect(screen.queryByText('Rahul')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await user.click(screen.getByRole('tab', { name: /Trainers/ }));
    expect(screen.getByText('Rahul')).toBeInTheDocument();
    expect(screen.queryByText('Aarav')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'suspended');
    expect(screen.getByText('Aarav')).toBeInTheDocument();
    expect(screen.queryByText('Priya')).not.toBeInTheDocument();
  });

  it("shows a trainer's shift today and weekly hours from the roster API", async () => {
    const today = todayIst();
    mockFetch({
      ...asRole('owner'),
      'GET /api/users': () => ({ body: { users } }),
      [`GET /api/roster?week=${thisWeekStart()}`]: () => ({
        body: {
          weekStart: thisWeekStart(),
          dates: [],
          timezone: 'Asia/Kolkata',
          trainers: [
            { trainerId: '3', firstName: 'Rahul', active: true, minutes: 2400, nearLimit: false },
          ],
          entries: [
            {
              id: 'e',
              trainerId: '3',
              date: today,
              shiftCode: 'EVENING',
              segments: [],
              note: null,
              updatedAt: '',
            },
          ],
          cover: [],
          flags: [],
        },
      }),
    });
    renderApp('/admin/users');
    const rahul = (await screen.findByText('Rahul')).closest('tr')!;
    await within(rahul).findByText('Evening');
    expect(within(rahul).getByText('40 h')).toBeInTheDocument();
  });
});

describe('role tabs', () => {
  it('renders All plus one tab per role with counts; admin gets no Owner tab', async () => {
    mockFetch({ ...asRole('owner'), 'GET /api/users': () => ({ body: { users } }) });
    renderApp('/admin/users');
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual([
      'All4',
      'Owner1',
      'Admins1',
      'Trainers1',
      'Members1',
    ]);
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'users-tab-all');
  });

  it('admin sees no Owner tab', async () => {
    const noOwner = users.filter((u) => u.role !== 'owner');
    mockFetch({ ...asRole('admin'), 'GET /api/users': () => ({ body: { users: noOwner } }) });
    renderApp('/admin/users');
    await screen.findByRole('tab', { name: /Trainers/ });
    expect(screen.queryByRole('tab', { name: /Owner/ })).toBeNull();
  });

  it('switching tab filters the list, arrows move between tabs, Reset returns to All', async () => {
    mockFetch({ ...asRole('owner'), 'GET /api/users': () => ({ body: { users } }) });
    const user = userEvent.setup();
    const router = renderApp('/admin/users');
    await user.click(await screen.findByRole('tab', { name: /Trainers/ }));
    expect(router.state.location.search).toBe('?role=trainer');
    expect(screen.getByRole('tab', { name: /Trainers/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Rahul')).toBeInTheDocument();
    expect(screen.queryByText('Priya')).not.toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /Members/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Aarav')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByRole('tab', { name: /All/ })).toHaveAttribute('aria-selected', 'true');
    expect(router.state.location.search).toBe('');
    expect(screen.getByText('Priya')).toBeInTheDocument();
  });

  it('?role= selects the tab; an invalid value falls back to All', async () => {
    mockFetch({ ...asRole('owner'), 'GET /api/users': () => ({ body: { users } }) });
    renderApp('/admin/users?role=trainer');
    expect(await screen.findByRole('tab', { name: /Trainers/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.queryByText('Priya')).not.toBeInTheDocument();
  });

  it('an invalid ?role= falls back to All', async () => {
    mockFetch({ ...asRole('owner'), 'GET /api/users': () => ({ body: { users } }) });
    renderApp('/admin/users?role=nope');
    expect(await screen.findByRole('tab', { name: /All/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('create form role defaults to the selected tab when the viewer may create it', async () => {
    mockFetch({ ...asRole('owner'), 'GET /api/users': () => ({ body: { users } }) });
    const user = userEvent.setup();
    renderApp('/admin/users?role=trainer');
    await user.click(await screen.findByRole('button', { name: 'Add user' }));
    expect(await screen.findByLabelText('Role')).toHaveValue('trainer');
  });

  it('owner tab does not change the default (owner cannot be created)', async () => {
    mockFetch({ ...asRole('owner'), 'GET /api/users': () => ({ body: { users } }) });
    const user = userEvent.setup();
    renderApp('/admin/users?role=owner');
    await user.click(await screen.findByRole('button', { name: 'Add user' }));
    expect(await screen.findByLabelText('Role')).toHaveValue('member');
  });
});
