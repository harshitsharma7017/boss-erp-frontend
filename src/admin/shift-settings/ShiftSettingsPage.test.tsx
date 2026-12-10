import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextMonday, tomorrow } from '../../lib/dates';
import { asRole, mockFetch, renderApp } from '../../test/render';

afterEach(() => vi.unstubAllGlobals());

const shiftTypes = [
  {
    id: '1',
    code: 'MORNING',
    name: 'Morning',
    segments: [{ start: '06:00', end: '12:00' }],
    active: true,
    builtIn: true,
    color: null,
  },
  {
    id: '2',
    code: 'EVENING',
    name: 'Evening',
    segments: [{ start: '16:00', end: '22:00' }],
    active: true,
    builtIn: true,
    color: null,
  },
  {
    id: '3',
    code: 'SPLIT',
    name: 'Split',
    segments: [
      { start: '06:00', end: '10:00' },
      { start: '17:00', end: '21:00' },
    ],
    active: true,
    builtIn: true,
    color: null,
  },
  { id: '4', code: 'OFF', name: 'Off', segments: [], active: true, builtIn: true, color: null },
];
const settings = {
  settings: {
    blocks: {
      MORNING: { start: '06:00', end: '12:00' },
      EVENING: { start: '16:00', end: '22:00' },
    },
    graceMinutes: 0,
    weekStartsOn: 'MONDAY',
    timezone: 'Asia/Kolkata',
  },
  coverRules: [
    { block: 'MORNING', dayType: 'WEEKDAY', requiredCount: 3 },
    { block: 'MORNING', dayType: 'SUNDAY', requiredCount: 2 },
    { block: 'EVENING', dayType: 'WEEKDAY', requiredCount: 3 },
    { block: 'EVENING', dayType: 'SUNDAY', requiredCount: 2 },
  ],
};

const late = {
  id: '9',
  code: 'X_ABCD1234',
  name: 'Late',
  segments: [{ start: '12:00', end: '18:00' }],
  active: true,
  builtIn: false,
  color: 'teal',
};

function setup(
  put: (url: string, init?: RequestInit) => { body: unknown },
  types: unknown[] = shiftTypes,
  extra: Record<
    string,
    (url: string, init?: RequestInit) => { status?: number; body: unknown }
  > = {},
) {
  return mockFetch({
    ...asRole('owner'),
    ...extra,
    'GET /api/shift-types': () => ({ body: { shiftTypes: types } }),
    'GET /api/settings': () => ({ body: settings }),
    'GET /api/auth/csrf': () => ({ body: { csrfToken: 'tok' } }),
    'PUT /api/shift-types/MORNING': put,
    'PUT /api/settings': put,
  });
}

const sent = (fetchMock: ReturnType<typeof mockFetch>, method: string) =>
  fetchMock.mock.calls
    .filter(([, i]) => i?.method === method)
    .map(([u, i]) => ({ url: String(u), body: JSON.parse(String(i!.body)) }));

describe('custom shift types', () => {
  it('creates a shift from the sheet and posts the contract body', async () => {
    const fetchMock = setup(() => ({ body: {} }), shiftTypes, {
      'POST /api/shift-types': () => ({ status: 201, body: { shiftType: late } }),
    });
    const user = userEvent.setup();
    renderApp('/admin/shift-settings');
    await user.click(await screen.findByRole('button', { name: 'Create shift' }));
    const form = await screen.findByRole('form', { name: 'Create shift' });
    await user.type(within(form).getByLabelText('Name'), 'Late');
    await user.selectOptions(within(form).getByLabelText('Colour'), 'teal');
    await user.selectOptions(within(form).getByLabelText('Segment 1: Start'), '12:00');
    await user.selectOptions(within(form).getByLabelText('Segment 1: End'), '18:00');
    await user.click(within(form).getByRole('button', { name: 'Create shift' }));
    await waitFor(() => expect(sent(fetchMock, 'POST')).toHaveLength(1));
    expect(sent(fetchMock, 'POST')[0]).toEqual({
      url: '/api/shift-types',
      body: { name: 'Late', color: 'teal', segments: [{ start: '12:00', end: '18:00' }] },
    });
  });

  it('refuses overlapping segments and shows a name clash next to the form', async () => {
    setup(() => ({ body: {} }), shiftTypes, {
      'POST /api/shift-types': () => ({ status: 409, body: { error: { message: 'x' } } }),
    });
    const user = userEvent.setup();
    renderApp('/admin/shift-settings');
    await user.click(await screen.findByRole('button', { name: 'Create shift' }));
    const form = await screen.findByRole('form', { name: 'Create shift' });
    await user.type(within(form).getByLabelText('Name'), 'Dup');
    await user.click(within(form).getByRole('button', { name: 'Add second segment' }));
    await user.selectOptions(within(form).getByLabelText('Segment 2: Start'), '10:00');
    await user.click(within(form).getByRole('button', { name: 'Create shift' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent(/must not overlap/);
    await user.click(within(form).getByRole('button', { name: 'Remove second segment' }));
    await user.click(within(form).getByRole('button', { name: 'Create shift' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent('already exists');
  });

  it('only custom types have Delete; the confirm explains the archive', async () => {
    const fetchMock = setup(() => ({ body: {} }), [...shiftTypes, late], {
      'DELETE /api/shift-types/X_ABCD1234': () => ({ body: { shiftType: late } }),
    });
    const user = userEvent.setup();
    renderApp('/admin/shift-settings');
    const own = await screen.findByRole('region', { name: 'Late' });
    expect(
      within(await screen.findByRole('region', { name: 'Morning' })).queryByRole('button', {
        name: 'Delete',
      }),
    ).toBeNull();
    await user.click(within(own).getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/keep their name, times and hours/);
    await user.click(within(dialog).getByRole('button', { name: 'Delete shift' }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'DELETE')).toBe(true),
    );
  });
});

describe('A1 shift settings', () => {
  it('saves a shift type with "apply from" (unchecked by default, next Monday, min tomorrow)', async () => {
    const fetchMock = setup(() => ({
      body: { shiftType: shiftTypes[0], updatedEntries: 3 },
    }));
    const user = userEvent.setup();
    renderApp('/admin/shift-settings');
    const card = await screen.findByRole('region', { name: 'Morning' });
    await user.selectOptions(within(card).getByLabelText('Morning 1: Start'), '05:30');
    await user.click(within(card).getByRole('button', { name: 'Save' }));

    const dialog = screen.getByRole('dialog');
    const box = within(dialog).getByLabelText('Apply to existing weeks');
    expect(box).not.toBeChecked();
    const date = within(dialog).getByLabelText('Apply from');
    expect(date).toHaveValue(nextMonday());
    expect(date).toHaveAttribute('min', tomorrow());

    await user.click(box);
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent(fetchMock, 'PUT')).toHaveLength(1));
    expect(sent(fetchMock, 'PUT')[0]).toEqual({
      url: '/api/shift-types/MORNING',
      body: {
        segments: [{ start: '05:30', end: '12:00' }],
        applyFrom: nextMonday(),
      },
    });
    expect(await screen.findByText('3 entries updated')).toBeInTheDocument();
  });

  it('without the checkbox no applyFrom is sent', async () => {
    const fetchMock = setup(() => ({ body: { shiftType: shiftTypes[0], updatedEntries: 0 } }));
    const user = userEvent.setup();
    renderApp('/admin/shift-settings');
    const card = await screen.findByRole('region', { name: 'Morning' });
    await user.click(within(card).getByRole('button', { name: 'Save' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent(fetchMock, 'PUT')).toHaveLength(1));
    expect(sent(fetchMock, 'PUT')[0]!.body).toEqual({
      segments: [{ start: '06:00', end: '12:00' }],
    });
  });

  it('saves block hours, cover rules and grace minutes', async () => {
    const fetchMock = setup(() => ({ body: settings }));
    const user = userEvent.setup();
    renderApp('/admin/shift-settings');
    const form = await screen.findByRole('form', { name: 'Cover blocks' });
    await user.clear(within(form).getByLabelText('Grace minutes'));
    await user.type(within(form).getByLabelText('Grace minutes'), '10');
    await user.clear(within(form).getByLabelText('Morning, Sunday'));
    await user.type(within(form).getByLabelText('Morning, Sunday'), '3');
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent(fetchMock, 'PUT')).toHaveLength(1));
    const body = sent(fetchMock, 'PUT')[0]!.body;
    expect(body.graceMinutes).toBe(10);
    expect(body.coverRules).toContainEqual({
      block: 'MORNING',
      dayType: 'SUNDAY',
      requiredCount: 3,
    });
    expect(body.coverRules).toHaveLength(4);
  });
});
