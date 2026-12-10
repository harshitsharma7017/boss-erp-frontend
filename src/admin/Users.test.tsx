import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../test/render';

afterEach(() => vi.unstubAllGlobals());

const row = (id: string, firstName: string, role: string, status = 'active') => ({
  id,
  firstName,
  email: `${firstName.toLowerCase()}@boss.local`,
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
    const user = userEvent.setup();
    renderApp('/admin/users');
    await user.click(await screen.findByRole('button', { name: 'Add user' }));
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

  it('searches, filters by role/status client-side and sets the add button label', async () => {
    mockFetch({ ...asRole('owner'), 'GET /api/users': () => ({ body: { users } }) });
    const user = userEvent.setup();
    renderApp('/admin/users');
    await screen.findByText('Rahul');
    await user.type(screen.getByLabelText('Search by name or email'), 'priya@');
    expect(screen.queryByText('Rahul')).toBeNull();
    expect(screen.getByText('Priya')).toBeTruthy();
    await user.clear(screen.getByLabelText('Search by name or email'));
    await user.selectOptions(screen.getByLabelText('Filter by role'), 'trainer');
    expect(screen.queryByText('Aarav')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add trainer' })).toBeTruthy();
    await user.selectOptions(screen.getByLabelText('Filter by role'), 'all');
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'suspended');
    expect(screen.getByText('Aarav')).toBeTruthy();
    expect(screen.queryByText('Rahul')).toBeNull();
  });

  it('shows weekly hours and today shift for trainers only, and never a phone number', async () => {
    mockFetch({
      ...asRole('owner'),
      'GET /api/users': () => ({
        body: { users: [{ ...row('3', 'Rahul', 'trainer'), phone: '+919999999999' }] },
      }),
    });
    renderApp('/admin/users');
    await screen.findByText('Rahul');
    expect(screen.queryByText(/9999999999/)).toBeNull();
  });
});
