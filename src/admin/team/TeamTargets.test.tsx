import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { STAFF_TARGET_MONTHS_AHEAD } from '@contract';
import { addMonths, todayIst } from '../../lib/dates';
import { calls, renderPreview } from '../../preview/testing';
import { BOSS, PRIYA, teamApi } from '../../test/teamApi';
import { targetMonths } from './targetMonths';
import TeamPage from './TeamPage';

afterEach(() => {
  vi.unstubAllGlobals();
});

const person = (name: string) => screen.getByRole('region', { name });
const owner = (path: string, fake = teamApi(BOSS.id)) =>
  renderPreview(<TeamPage />, { role: 'owner', userId: BOSS.id, path, api: fake.api });
const admin = (path: string, fake = teamApi(PRIYA.id)) =>
  renderPreview(<TeamPage />, { role: 'admin', userId: PRIYA.id, path, api: fake.api });
const body = (fetchMock: Awaited<ReturnType<typeof owner>>['fetchMock'], method: string) =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === method)
    .map(([, init]) => JSON.parse(String(init!.body)) as Record<string, unknown>);

describe('Team: Staff targets (owner)', () => {
  it('lists every admin and trainer with figures in words and a spoken bar', async () => {
    await owner('/?tab=targets');
    await screen.findByText('11 of 20 · 55%');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Priya',
      'Rahul',
      'Neha',
      'Amit',
      'Sana',
      'Vikram',
    ]);
    const priya = within(person('Priya'));
    expect(priya.getByText('₹1,48,500 of ₹2,50,000 · 59%')).toBeInTheDocument();
    expect(priya.getByRole('progressbar', { name: 'Memberships sold' })).toHaveAttribute(
      'aria-valuetext',
      '11 of 20, 55 percent',
    );
    const rahul = within(person('Rahul'));
    expect(rahul.getByText('27 of 25 · 108%')).toBeInTheDocument();
    expect(rahul.getByText('PT sessions delivered')).toBeInTheDocument();
    expect(within(person('Vikram')).getByText('No targets this month')).toBeInTheDocument();
  });

  it('asks the API for each month, up to three months ahead', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await owner('/?tab=targets');
    await screen.findByText('11 of 20 · 55%');
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(await within(person('Priya')).findByText('19 of 18 · 106%')).toBeInTheDocument();
    expect(within(person('Sana')).getByText('No targets this month')).toBeInTheDocument();
    const previous = addMonths(todayIst().slice(0, 7), -1);
    expect(calls(fetchMock)).toContain(`GET /admin/staff-targets?month=${previous}`);
    for (let i = 0; i <= STAFF_TARGET_MONTHS_AHEAD; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Next month' }));
    }
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
    expect(targetMonths('2026-12-18')).toEqual({
      current: '2026-12',
      min: '2025-12',
      max: '2027-03',
    });
  });

  it('adds a target: the metric list follows the role, a custom one needs a name', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await owner('/?tab=targets');
    await screen.findByText('11 of 20 · 55%');
    await user.click(screen.getByRole('button', { name: 'Add target' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Add target' }));
    const options = () =>
      within(sheet.getByLabelText('What to count'))
        .getAllByRole('option')
        .map((o) => o.textContent);
    // The first person in the list is the admin: sales metrics, no clients.
    expect(options()).toEqual([
      'Memberships sold',
      'Renewals sold',
      'Leads converted',
      'Collections',
      'Custom target',
    ]);
    await user.selectOptions(sheet.getByLabelText('Staff member'), 'Vikram');
    expect(options()).toEqual(['Active clients', 'Custom target']);
    await user.selectOptions(sheet.getByLabelText('What to count'), 'Custom target');
    await user.type(sheet.getByLabelText('Target'), '12');
    await user.click(sheet.getByRole('button', { name: 'Add target' }));
    expect(sheet.getByRole('alert')).toHaveTextContent('Give the custom target a name.');
    await user.type(sheet.getByLabelText('Name of the target'), 'Bootcamp sign-ups');
    await user.click(sheet.getByRole('button', { name: 'Add target' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Added');
    const vikram = within(person('Vikram'));
    expect(await vikram.findByText('Bootcamp sign-ups')).toBeInTheDocument();
    expect(vikram.getByText('0 of 12 · 0%')).toBeInTheDocument();
    expect(body(fetchMock, 'PUT')).toEqual([
      {
        staffId: 'u-vikram',
        month: todayIst().slice(0, 7),
        metric: 'custom',
        label: 'Bootcamp sign-ups',
        target: 12,
      },
    ]);
  });

  it('takes collections in rupees (sent as paise), edits and deletes after a confirm', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await owner('/?tab=targets');
    await user.click(await screen.findByRole('button', { name: 'Edit Collections for Priya' }));
    let sheet = within(screen.getByRole('dialog', { name: 'Edit target' }));
    expect(sheet.getByLabelText('Staff member')).toBeDisabled();
    const value = sheet.getByLabelText('Target');
    expect(value).toHaveValue('250000');
    await user.clear(value);
    await user.type(value, '0');
    await user.click(sheet.getByRole('button', { name: 'Save target' }));
    expect(sheet.getByRole('alert')).toHaveTextContent('Enter a target of 1 or more.');
    await user.clear(value);
    await user.type(value, '300000');
    await user.click(sheet.getByRole('button', { name: 'Save target' }));
    expect(
      await within(person('Priya')).findByText('₹1,48,500 of ₹3,00,000 · 50%'),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
    expect(body(fetchMock, 'PUT')[0]).toMatchObject({ metric: 'collections', target: 30_000_000 });
    // Same metric: replaced in place, nothing deleted.
    expect(calls(fetchMock).filter((c) => c.startsWith('DELETE'))).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Delete Leads converted for Priya' }));
    sheet = within(screen.getByRole('dialog', { name: 'Delete this target?' }));
    expect(screen.getByRole('dialog')).toHaveTextContent(
      '“Leads converted” for Priya will be deleted.',
    );
    await user.click(sheet.getByRole('button', { name: 'Cancel' }));
    expect(within(person('Priya')).getByText('Leads converted')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete Leads converted for Priya' }));
    await user.click(screen.getByRole('button', { name: 'Delete target' }));
    await waitFor(() =>
      expect(within(person('Priya')).queryByText('Leads converted')).not.toBeInTheDocument(),
    );
    expect(calls(fetchMock)).toContain('DELETE /admin/staff-targets/st-3');
  });

  it('editing to another metric replaces the old target instead of adding a second', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await owner('/?tab=targets');
    await user.click(await screen.findByRole('button', { name: 'Edit Leads converted for Priya' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Edit target' }));
    await user.selectOptions(sheet.getByLabelText('What to count'), 'Renewals sold');
    await user.click(sheet.getByRole('button', { name: 'Save target' }));
    const priya = within(person('Priya'));
    expect(await priya.findByText('Renewals sold')).toBeInTheDocument();
    await waitFor(() => expect(priya.queryByText('Leads converted')).not.toBeInTheDocument());
    expect(calls(fetchMock)).toContain('DELETE /admin/staff-targets/st-3');
  });
});

describe('Team: KPI targets (owner)', () => {
  const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement;

  it('shows the seven targets of the month, revenue in rupees and an empty one for none', async () => {
    await owner('/?tab=kpi');
    expect((await screen.findByLabelText('Revenue')) as HTMLInputElement).toHaveValue('600000');
    expect(field('New members').value).toBe('30');
    expect(field('Lead conversion').value).toBe('');
    expect(field('Average daily check-ins').value).toBe('120');
    expect(screen.getAllByRole('textbox')).toHaveLength(7);
  });

  it('copies last month and saves with PUT, revenue in paise', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await owner('/?tab=kpi');
    await screen.findByLabelText('Revenue');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Copy from last month' })).toBeEnabled(),
    );
    await user.click(screen.getByRole('button', { name: 'Copy from last month' }));
    expect(field('Revenue').value).toBe('550000');
    expect(field('Lead conversion').value).toBe('25');
    await user.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    expect(
      screen.getByText("The Overview tiles compare this month's figures with these targets."),
    ).toBeInTheDocument();
    expect(body(fetchMock, 'PUT')[0]).toMatchObject({
      month: todayIst().slice(0, 7),
      targets: { revenue: 55_000_000, lead_conversion: 25 },
    });
  });

  it('refuses a rate over 100 and a word, and clears a target when its box is emptied', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await owner('/?tab=kpi');
    await screen.findByLabelText('Renewal rate');
    await user.clear(field('Renewal rate'));
    await user.type(field('Renewal rate'), '120');
    await user.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Renewal rate can be at most 100.');
    await user.clear(field('Renewal rate'));
    await user.type(field('Renewal rate'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Enter a number of 0 or more for Renewal rate.',
    );
    await user.clear(field('Renewal rate'));
    await user.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(body(fetchMock, 'PUT')[0]!.targets).toMatchObject({ renewal_rate: null });
  });

  it('keeps each month separate and disables Copy when the month before has no targets', async () => {
    const user = userEvent.setup();
    await owner('/?tab=kpi');
    await screen.findByLabelText('Revenue');
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await waitFor(() => expect(field('Revenue').value).toBe('550000'));
    expect(screen.getByRole('button', { name: 'Copy from last month' })).toBeDisabled();
  });
});

describe('Team: My targets (admin)', () => {
  it('shows only the admin own targets from /staff/me/work, with no add or edit controls', async () => {
    const { fetchMock } = await admin('/?tab=mine');
    expect(
      within(screen.getByRole('tablist', { name: 'Team sections' }))
        .getAllByRole('tab')
        .map((x) => x.textContent),
    ).toEqual(['Tasks', 'My targets']);
    const region = await screen.findByRole('region', { name: 'My targets this month' });
    const mine = within(region);
    expect(mine.getAllByRole('progressbar')).toHaveLength(3);
    expect(mine.getByText('3 of 8 · 38%')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add target' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Update progress' })).not.toBeInTheDocument();
    expect(calls(fetchMock)).toContain('GET /staff/me/work');
    expect(calls(fetchMock).some((c) => c.includes('/admin/staff-targets'))).toBe(false);
  });

  it('an admin sees no KPI tab even when asked for it', async () => {
    await admin('/?tab=kpi');
    expect(screen.getByRole('tab', { name: 'Tasks', selected: true })).toBeInTheDocument();
    expect(screen.queryByLabelText('Revenue')).not.toBeInTheDocument();
  });

  it('a custom target takes a progress figure and saves it', async () => {
    const user = userEvent.setup();
    const fake = teamApi(PRIYA.id);
    fake.state.targets.push({
      id: 'st-desk',
      staff: PRIYA,
      month: todayIst().slice(0, 7),
      metric: 'custom',
      label: 'Desk audits',
      target: 10,
      actual: 0,
      unit: 'count',
    });
    const { fetchMock } = await admin('/?tab=mine', fake);
    const input = await screen.findByLabelText('Progress so far: Desk audits');
    await user.clear(input);
    await user.type(input, 'x');
    await user.click(screen.getByRole('button', { name: 'Update progress' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a whole number, 0 or more.');
    await user.clear(input);
    await user.type(input, '4');
    await user.click(screen.getByRole('button', { name: 'Update progress' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    expect(await screen.findByText('4 of 10 · 40%')).toBeInTheDocument();
    expect(calls(fetchMock)).toContain('PATCH /staff/me/targets/st-desk/progress');
    expect(body(fetchMock, 'PATCH')).toEqual([{ manualProgress: 4 }]);
  });
});
