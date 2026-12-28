import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../test/render';

// docs/multi-gym-plan.md: MG-01 (Gyms page) and MG-12 (switcher).
const gym = (id: string, name: string, code: string, active = true) => ({
  id,
  name,
  code,
  city: 'Coimbatore',
  address: '',
  active,
  createdAt: '2026-12-01T00:00:00.000Z',
});

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('Gyms page (MG-01)', () => {
  it('lists gyms and adds one with an upper-case code', async () => {
    let list = [gym('g1', 'BOSS Fitness', 'MAIN')];
    const fetchMock = mockFetch({
      ...asRole('owner'),
      'GET /api/gyms': () => ({ body: { gyms: list } }),
      'POST /api/gyms': (_u, init) => {
        const body = JSON.parse(String(init!.body));
        const made = gym('g2', body.name, body.code);
        list = [...list, made];
        return { status: 201, body: { gym: made } };
      },
    });
    renderApp('/admin/gyms');
    const region = await screen.findByRole('region', { name: 'Your gyms' });
    expect(await within(region).findByText('BOSS Fitness')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Name'), 'BOSS Vadavalli');
    await userEvent.type(screen.getByLabelText('Short code'), 'vdv');
    await userEvent.type(screen.getByLabelText('City'), 'Coimbatore');
    await userEvent.click(screen.getByRole('button', { name: 'Add gym' }));

    const listed = () => within(screen.getByRole('region', { name: 'Your gyms' }));
    await waitFor(() => expect(listed().getByText('BOSS Vadavalli')).toBeInTheDocument());
    const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST' && i.body);
    expect(JSON.parse(String(post![1]!.body))).toEqual({
      name: 'BOSS Vadavalli',
      code: 'VDV',
      city: 'Coimbatore',
    });
  });

  it('keeps Add gym disabled until the code is 2 to 6 letters', async () => {
    mockFetch({ ...asRole('owner'), 'GET /api/gyms': () => ({ body: { gyms: [] } }) });
    renderApp('/admin/gyms');
    await userEvent.type(await screen.findByLabelText('Name'), 'X');
    await userEvent.type(screen.getByLabelText('Short code'), 'V1');
    expect(screen.getByRole('button', { name: 'Add gym' })).toBeDisabled();
    await userEvent.clear(screen.getByLabelText('Short code'));
    await userEvent.type(screen.getByLabelText('Short code'), 'VD');
    expect(screen.getByRole('button', { name: 'Add gym' })).toBeEnabled();
  });

  it('shows a taken code and archives a gym', async () => {
    let list = [gym('g1', 'BOSS Fitness', 'MAIN'), gym('g2', 'Vadavalli', 'VDV')];
    const fetchMock = mockFetch({
      ...asRole('owner'),
      'GET /api/gyms': () => ({ body: { gyms: list } }),
      'POST /api/gyms': () => ({
        status: 409,
        body: { error: { code: 'gym_code_taken', message: 'taken' } },
      }),
      'PATCH /api/gyms/g2': (_u, init) => {
        const body = JSON.parse(String(init!.body));
        list = list.map((g) => (g.id === 'g2' ? { ...g, ...body } : g));
        return { body: { gym: list[1] } };
      },
    });
    renderApp('/admin/gyms');
    await userEvent.type(await screen.findByLabelText('Name'), 'Dup');
    await userEvent.type(screen.getByLabelText('Short code'), 'VDV');
    await userEvent.click(screen.getByRole('button', { name: 'Add gym' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Another gym already uses that code.',
    );

    const region = screen.getByRole('region', { name: 'Your gyms' });
    const row = within(region).getByText('Vadavalli').closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(within(row).getByText('Archived')).toBeInTheDocument());
    const patch = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/gyms/g2'));
    expect(JSON.parse(String(patch![1]!.body))).toEqual({ active: false });
  });

  it('is owner only', async () => {
    mockFetch({ ...asRole('admin') });
    const router = renderApp('/admin/gyms');
    await waitFor(() => expect(router.state.location.pathname).not.toBe('/admin/gyms'));
  });
});

describe('owner gym switcher (MG-12)', () => {
  const headerOf = (init?: RequestInit) =>
    (init?.headers as Record<string, string> | undefined)?.['X-Boss-Gym'];

  it('starts in the first gym, sends it on requests and refetches on switch', async () => {
    const fetchMock = mockFetch({
      ...asRole('owner'),
      'GET /api/gyms': () => ({
        body: { gyms: [gym('g1', 'BOSS Fitness', 'MAIN'), gym('g2', 'Vadavalli', 'VDV')] },
      }),
    });
    renderApp('/admin/gyms');
    const select = (await screen.findAllByRole('combobox', { name: 'Gym' }))[0]!;
    await waitFor(() => expect(select).toHaveValue('g1'));
    expect(localStorage.getItem('boss.gym')).toBe('g1');
    expect(within(select).getByRole('option', { name: 'All gyms' })).toBeInTheDocument();

    const before = fetchMock.mock.calls.length;
    await userEvent.selectOptions(select, 'g2');
    expect(localStorage.getItem('boss.gym')).toBe('g2');
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(before));
    const later = fetchMock.mock.calls.slice(before);
    expect(later.some(([, init]) => headerOf(init) === 'g2')).toBe(true);
  });

  it('is hidden with one gym and sends no header', async () => {
    localStorage.setItem('boss.gym', 'stale');
    const fetchMock = mockFetch({
      ...asRole('owner'),
      'GET /api/gyms': () => ({ body: { gyms: [gym('g1', 'BOSS Fitness', 'MAIN')] } }),
    });
    renderApp('/admin/gyms');
    await screen.findByText('Your gyms');
    await waitFor(() => expect(localStorage.getItem('boss.gym')).toBeNull());
    expect(screen.queryByRole('combobox', { name: 'Gym' })).not.toBeInTheDocument();
    const last = fetchMock.mock.calls.at(-1)!;
    expect(headerOf(last[1])).toBeUndefined();
  });

  it('staff see their gym name and never a switcher', async () => {
    mockFetch({ ...asRole('admin') });
    renderApp('/admin/overview');
    expect((await screen.findAllByText('Saibaba Colony')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('combobox', { name: 'Gym' })).not.toBeInTheDocument();
  });
});

describe('first load with several gyms (MG-12)', () => {
  it('waits for the switcher choice, so no gym-scoped request goes out without a gym', async () => {
    const fetchMock = mockFetch({
      ...asRole('owner'),
      'GET /api/gyms': () => ({
        body: { gyms: [gym('g1', 'Main', 'MAIN'), gym('g2', 'Vadavalli', 'VDV')] },
      }),
      'GET /api/users': () => ({ body: { users: [] } }),
    });
    renderApp('/admin/users');
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/api/users'))).toBe(true),
    );
    expect(localStorage.getItem('boss.gym')).toBe('g1');
    const scoped = fetchMock.mock.calls.filter(
      ([u]) => !/\/api\/(auth|gyms|notifications)/.test(String(u)),
    );
    for (const [u, init] of scoped) {
      expect((init?.headers as Record<string, string> | undefined)?.['X-Boss-Gym'], String(u)).toBe(
        'g1',
      );
    }
  });
});

describe('All gyms note (MG-04)', () => {
  it('says writes need one gym, and picking one switches to it', async () => {
    localStorage.setItem('boss.gym', 'all');
    const fetchMock = mockFetch({
      ...asRole('owner'),
      'GET /api/gyms': () => ({
        body: { gyms: [gym('g1', 'Main', 'MAIN'), gym('g2', 'Vadavalli', 'VDV')] },
      }),
      'GET /api/users': () => ({ body: { users: [] } }),
    });
    renderApp('/admin/users');
    const note = await screen.findByRole('note');
    expect(note).toHaveTextContent('Pick one gym to add or change anything');
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([u, i]) =>
            String(u).includes('/api/users') &&
            (i?.headers as Record<string, string>)['X-Boss-Gym'] === 'all',
        ),
      ).toBe(true),
    );
    await userEvent.selectOptions(within(note).getByLabelText('Pick a gym'), 'g2');
    expect(localStorage.getItem('boss.gym')).toBe('g2');
    await waitFor(() => expect(screen.queryByRole('note')).toBeNull());
  });

  it('is not shown in one gym', async () => {
    localStorage.setItem('boss.gym', 'g1');
    mockFetch({
      ...asRole('owner'),
      'GET /api/gyms': () => ({
        body: { gyms: [gym('g1', 'Main', 'MAIN'), gym('g2', 'Vadavalli', 'VDV')] },
      }),
      'GET /api/users': () => ({ body: { users: [] } }),
    });
    renderApp('/admin/users');
    await screen.findByRole('button', { name: 'Add user' });
    expect(screen.queryByRole('note')).toBeNull();
  });
});
