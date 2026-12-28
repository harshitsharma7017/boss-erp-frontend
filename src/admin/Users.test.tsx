import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { thisWeekStart, todayIst } from '../lib/dates';
import { asRole, mockFetch, renderApp } from '../test/render';
import { catalog, membership } from './finance/financeTestKit';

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
  memberDetails: null,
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
    // Members need gender and date of birth (Gym Buddy 18+ check).
    await user.selectOptions(screen.getByLabelText('Gender'), 'female');
    await user.type(screen.getByLabelText('Date of birth'), '1998-05-04');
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
      gender: 'female',
      dateOfBirth: '1998-05-04',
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

describe('Staff Directory: member gender, DOB and women-only verification (Sprint 3)', () => {
  const details = (over: object = {}) => ({
    gender: 'female',
    dateOfBirth: '1999-09-30',
    womenOnlyVerified: false,
    buddyRestricted: false,
    buddyOptedIn: true,
    feedRestrictedAt: null,
    ...over,
  });
  const asha = { ...row('5', 'Asha', 'member'), status: 'active', memberDetails: details() };
  const csrf = { 'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }) };

  it('the create form asks for gender and date of birth for members only, and sends them', async () => {
    const fetchMock = mockFetch({
      ...asRole('admin'),
      ...csrf,
      'GET /api/users': () => ({ body: { users } }),
      'POST /api/users': () => ({
        status: 201,
        body: { user: row('9', 'Nia', 'member'), temporaryPassword: 'abcdefghijklmn' },
      }),
    });
    const user = userEvent.setup();
    renderApp('/admin/users');
    await user.click(await screen.findByRole('button', { name: 'Add user' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add user' });
    // Member is the default role for an admin.
    expect(within(dialog).getByLabelText('Date of birth')).toBeRequired();
    expect(within(dialog).getByText(/18\+ check/)).toBeInTheDocument();
    await user.selectOptions(within(dialog).getByLabelText('Role'), 'trainer');
    expect(within(dialog).queryByLabelText('Date of birth')).not.toBeInTheDocument();
    await user.selectOptions(within(dialog).getByLabelText('Role'), 'member');
    await user.type(within(dialog).getByLabelText('Email'), 'nia@boss.local');
    await user.type(within(dialog).getByLabelText('First name'), 'Nia');
    await user.type(within(dialog).getByLabelText('Mobile number'), '9800001234');
    await user.selectOptions(within(dialog).getByLabelText('Gender'), 'female');
    await user.type(within(dialog).getByLabelText('Date of birth'), '1998-05-04');
    await user.click(within(dialog).getByRole('button', { name: 'Create user' }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'POST')).toBe(true),
    );
    const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')!;
    expect(JSON.parse(String(post[1]!.body))).toMatchObject({
      role: 'member',
      gender: 'female',
      dateOfBirth: '1998-05-04',
    });
  });

  it('Member details edits gender and DOB with a PATCH of only the changed fields', async () => {
    const fetchMock = mockFetch({
      ...asRole('admin'),
      ...csrf,
      'GET /api/users': () => ({ body: { users: [...users, asha] } }),
      'PATCH /api/users/5/member-details': () => ({ body: { user: asha } }),
    });
    const user = userEvent.setup();
    renderApp('/admin/users');
    await user.click(await screen.findByRole('button', { name: 'Member details for Asha' }));
    const dialog = await screen.findByRole('dialog', { name: 'Member details for Asha' });
    expect(within(dialog).getByText('Opted in')).toBeInTheDocument();
    const save = within(dialog).getByRole('button', { name: 'Save details' });
    expect(save).toBeDisabled();
    await user.clear(within(dialog).getByLabelText('Date of birth'));
    await user.type(within(dialog).getByLabelText('Date of birth'), '1990-01-02');
    await user.click(save);
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PATCH')).toBe(true),
    );
    const patch = fetchMock.mock.calls.find(([, i]) => i?.method === 'PATCH')!;
    expect(JSON.parse(String(patch[1]!.body))).toEqual({ dateOfBirth: '1990-01-02' });
    expect(await within(dialog).findByText('Details saved.')).toBeInTheDocument();
  });

  it('verifies a woman in person, and only offers it when gender is female', async () => {
    const man = { ...row('6', 'Raj', 'member'), memberDetails: details({ gender: 'male' }) };
    const fetchMock = mockFetch({
      ...asRole('owner'),
      ...csrf,
      'GET /api/users': () => ({ body: { users: [...users, asha, man] } }),
      'POST /api/users/5/women-only-verification': () => ({ body: { user: asha } }),
    });
    const user = userEvent.setup();
    renderApp('/admin/users');
    await user.click(await screen.findByRole('button', { name: 'Member details for Raj' }));
    let dialog = await screen.findByRole('dialog', { name: 'Member details for Raj' });
    expect(within(dialog).getByText('Set gender to female to verify.')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Mark as verified' })).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    await user.click(screen.getByRole('button', { name: 'Member details for Asha' }));
    dialog = await screen.findByRole('dialog', { name: 'Member details for Asha' });
    expect(within(dialog).getByText('Verified in person at the front desk')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Mark as verified' }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([u, i]) =>
            i?.method === 'POST' && String(u).endsWith('/users/5/women-only-verification'),
        ),
      ).toBe(true),
    );
  });

  it('shows no Member details action for trainers or staff', async () => {
    mockFetch({ ...asRole('admin'), 'GET /api/users': () => ({ body: { users } }) });
    renderApp('/admin/users');
    await screen.findByText('Rahul');
    expect(screen.queryByRole('button', { name: /Member details for/ })).not.toBeInTheDocument();
  });
});

describe('Add member with a membership (FIN-03 UI)', () => {
  const withCatalog = (extra: Record<string, () => { status?: number; body: unknown }> = {}) => ({
    ...asRole('admin'),
    'GET /api/users': () => ({ body: { users } }),
    'GET /api/admin/catalog': () => ({ body: catalog() }),
    ...extra,
  });
  const created = (warnings: string[] = []) => ({
    status: 201,
    body: {
      user: row('9', 'Nia', 'member'),
      temporaryPassword: 'Abcdefghjk2345',
      membership: membership({
        id: 'ms9',
        trainer: { id: '3', firstName: 'Rahul', role: 'trainer' },
      }),
      payment: null,
      warnings,
    },
  });
  async function fillMember(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByLabelText('Email'), 'nia@boss.local');
    await user.type(screen.getByLabelText('First name'), 'Nia');
    await user.selectOptions(screen.getByLabelText('Gender'), 'female');
    await user.type(screen.getByLabelText('Date of birth'), '1998-05-04');
    await user.type(screen.getByLabelText('Mobile number'), '9876543210');
  }

  it('choosing Pilates fills in plan, batch, trainer and fee, then adds the member, membership and payment in one step', async () => {
    const f = mockFetch(withCatalog({ 'POST /api/admin/members': () => created() }));
    const user = userEvent.setup();
    renderApp('/admin/users');
    await user.click(await screen.findByRole('button', { name: 'Add user' }));
    await fillMember(user);
    const mode = await screen.findByLabelText('Mode');
    expect(within(mode).getByRole('option', { selected: true })).toHaveTextContent(
      'No membership yet',
    );
    expect(screen.queryByLabelText('Plan')).toBeNull();
    await user.selectOptions(mode, 'm-pil');
    const sheet = screen.getByRole('dialog', { name: 'Add user' });
    expect(
      within(within(sheet).getByLabelText('Plan')).getByRole('option', { selected: true }),
    ).toHaveTextContent('3 months · ₹8,000');
    expect(
      within(within(sheet).getByLabelText('Batch')).getByRole('option', { selected: true }),
    ).toHaveTextContent('Pilates 7 AM');
    expect(within(sheet).getByLabelText('Price')).toHaveTextContent('Price to pay₹8,000');
    await user.click(within(sheet).getByLabelText('Take a payment now'));
    expect(within(sheet).getByLabelText('Amount')).toHaveValue('8000');
    await user.click(within(sheet).getByRole('button', { name: 'Create user' }));

    const reveal = await screen.findByRole('status', { name: /temporary/i });
    expect(within(reveal).getByText('Abcdefghjk2345')).toBeInTheDocument();
    const post = f.mock.calls.find(([u]) => String(u) === '/api/admin/members')!;
    const body = JSON.parse(String(post[1]!.body));
    expect(body.user).toEqual({
      email: 'nia@boss.local',
      firstName: 'Nia',
      phone: '+919876543210',
      gender: 'female',
      dateOfBirth: '1998-05-04',
    });
    expect(body.membership).toMatchObject({ planId: 'p-pil3', batchId: 'b-pil-am', offerId: null });
    expect(body.membership.startDate).toBe(todayIst());
    expect(body.payment).toMatchObject({
      amountPaise: 800000,
      method: 'cash',
      receivedOn: todayIst(),
    });
    expect(body.membership.clientId).not.toBe(body.payment.clientId);
    expect(await screen.findByRole('link', { name: 'Open membership' })).toHaveAttribute(
      'href',
      '/admin/members/9',
    );
  });

  it('with no mode it is the unchanged POST /users', async () => {
    const f = mockFetch(
      withCatalog({
        'POST /api/users': () => ({
          status: 201,
          body: { user: row('9', 'Nia', 'member'), temporaryPassword: 'Abcdefghjk2345' },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/users');
    await user.click(await screen.findByRole('button', { name: 'Add user' }));
    await fillMember(user);
    await screen.findByLabelText('Mode');
    await user.click(screen.getByRole('button', { name: 'Create user' }));
    await screen.findByText('Abcdefghjk2345');
    expect(f.mock.calls.some(([u]) => String(u) === '/api/admin/members')).toBe(false);
    expect(f.mock.calls.some(([u, i]) => String(u) === '/api/users' && i?.method === 'POST')).toBe(
      true,
    );
    expect(screen.queryByRole('link', { name: 'Open membership' })).toBeNull();
  });

  it('a membership error keeps the sheet open with its message and sends nothing else', async () => {
    mockFetch(
      withCatalog({
        'POST /api/admin/members': () => ({
          status: 409,
          body: { error: { code: 'batch_full', message: 'x' } },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/users');
    await user.click(await screen.findByRole('button', { name: 'Add user' }));
    await fillMember(user);
    await user.selectOptions(await screen.findByLabelText('Mode'), 'm-gym');
    await user.click(screen.getByRole('button', { name: 'Create user' }));
    expect(await screen.findByText(/That batch is full/)).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Add user' })).toBeInTheDocument();
    expect(screen.queryByText('Abcdefghjk2345')).toBeNull();
  });

  it('an existing email is still reported as in use', async () => {
    mockFetch(
      withCatalog({
        'POST /api/admin/members': () => ({
          status: 409,
          body: { error: { code: 'contact_in_use', message: 'x' } },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/users');
    await user.click(await screen.findByRole('button', { name: 'Add user' }));
    await fillMember(user);
    await user.selectOptions(await screen.findByLabelText('Mode'), 'm-gym');
    await user.click(screen.getByRole('button', { name: 'Create user' }));
    expect(await screen.findByText(/already exists|already in use|exists/i)).toBeInTheDocument();
  });

  it('?add=trainer opens the sheet with Trainer chosen and no membership section', async () => {
    mockFetch(withCatalog());
    renderApp('/admin/users?add=trainer');
    const role = await screen.findByLabelText('Role');
    expect(role).toHaveValue('trainer');
    expect(screen.queryByLabelText('Mode')).toBeNull();
  });

  it('Staff Directory member rows link to their membership', async () => {
    mockFetch(withCatalog());
    renderApp('/admin/users');
    await screen.findByText('Rahul');
    const rows = screen.getAllByRole('row');
    const aarav = rows.find((r) => within(r).queryByText('Aarav'))!;
    expect(within(aarav).getByRole('link', { name: 'Membership of Aarav' })).toHaveAttribute(
      'href',
      '/admin/members/4',
    );
    const rahul = rows.find((r) => within(r).queryByText('Rahul'))!;
    expect(within(rahul).queryByRole('link', { name: /Membership of/ })).toBeNull();
  });
});

describe('moving people between gyms (MG-09)', () => {
  const gym = (id: string, name: string) => ({
    id,
    name,
    code: id.toUpperCase(),
    city: '',
    address: '',
    active: true,
    createdAt: '2026-12-01T00:00:00.000Z',
  });

  it('the owner moves a trainer to another gym from the switcher gym', async () => {
    localStorage.setItem('boss.gym', 'g1');
    const fetchMock = mockFetch({
      ...asRole('owner'),
      'GET /api/users': () => ({ body: { users } }),
      'GET /api/gyms': () => ({ body: { gyms: [gym('g1', 'Main'), gym('g2', 'Vadavalli')] } }),
      'POST /api/users/3/move-gym': () => ({ status: 204, body: null }),
    });
    renderApp('/admin/users');
    await userEvent.click(
      (await screen.findAllByRole('button', { name: 'Move Rahul to another gym' }))[0]!,
    );
    const dialog = await screen.findByRole('dialog', { name: 'Move Rahul to another gym' });
    expect(within(dialog).getByLabelText('New gym')).toHaveValue('g2');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Move to gym' }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([u, i]) => String(u).endsWith('/users/3/move-gym') && i?.method === 'POST',
        ),
      ).toBe(true),
    );
    const call = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/move-gym'))!;
    expect(JSON.parse(String(call[1]!.body))).toEqual({ gymId: 'g2' });
    localStorage.clear();
  });

  it('admins never see Move', async () => {
    mockFetch({ ...asRole('admin'), 'GET /api/users': () => ({ body: { users } }) });
    renderApp('/admin/users');
    await screen.findByText('Rahul');
    expect(screen.queryByRole('button', { name: /to another gym/ })).toBeNull();
  });
});
