import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addMonths } from '../../lib/dates';
import { expectNoOutreach, renderPreview } from '../../preview/testing';
import { resetPreviewStores } from '../../preview/store';
import { demoKpiTargets, demoStaffTargets, sampleMonths } from './demoData';
import TeamPage from './TeamPage';

afterEach(() => {
  resetPreviewStores();
  vi.unstubAllGlobals();
});

const person = (name: string) => screen.getByRole('region', { name });

describe('Team: Staff targets (owner)', () => {
  it('lists every staff member with figures in words and a spoken bar', async () => {
    await renderPreview(<TeamPage />, { path: '/?tab=targets' });
    expect(screen.getByText('Sample data')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Priya',
      'Rahul',
      'Neha',
      'Amit',
      'Sana',
      'Vikram',
    ]);
    const priya = within(person('Priya'));
    expect(priya.getByText('11 of 20 · 55%')).toBeInTheDocument();
    expect(priya.getByText('₹1,48,500 of ₹2,50,000 · 59%')).toBeInTheDocument();
    expect(priya.getByRole('progressbar', { name: 'Memberships sold' })).toHaveAttribute(
      'aria-valuetext',
      '11 of 20, 55 percent',
    );
    const rahul = within(person('Rahul'));
    expect(rahul.getByText('27 of 25 · 108%')).toBeInTheDocument();
    expect(rahul.getByText('PT sessions delivered')).toBeInTheDocument();
    expect(rahul.getByRole('progressbar', { name: 'Active clients' })).toHaveAttribute(
      'aria-valuenow',
      '25',
    );
    expect(within(person('Vikram')).getByText('No targets this month')).toBeInTheDocument();
  });

  it('switches to last month and cannot go past this month', async () => {
    const user = userEvent.setup();
    await renderPreview(<TeamPage />, { path: '/?tab=targets' });
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();
    expect(within(person('Priya')).getByText('19 of 18 · 106%')).toBeInTheDocument();
    expect(within(person('Sana')).getByText('No targets this month')).toBeInTheDocument();
  });

  it('adds a target: Active clients only for a trainer, a custom one needs a name', async () => {
    const user = userEvent.setup();
    await renderPreview(<TeamPage />, { path: '/?tab=targets' });
    await user.click(screen.getByRole('button', { name: 'Add target' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Add target' }));
    const options = () =>
      within(sheet.getByLabelText('What to count'))
        .getAllByRole('option')
        .map((o) => o.textContent);
    // The first person in the list is the admin: not a trainer.
    expect(options()).not.toContain('Active clients');
    await user.selectOptions(sheet.getByLabelText('Staff member'), 'Vikram');
    expect(options()).toContain('Active clients');
    await user.selectOptions(sheet.getByLabelText('What to count'), 'Custom target');
    await user.type(sheet.getByLabelText('Target'), '12');
    await user.click(sheet.getByRole('button', { name: 'Add target' }));
    expect(sheet.getByRole('alert')).toHaveTextContent('Give the custom target a name.');
    await user.type(sheet.getByLabelText('Name of the target'), 'Bootcamp sign-ups');
    await user.click(sheet.getByRole('button', { name: 'Add target' }));
    expect(screen.getByRole('status')).toHaveTextContent('Added to this preview (not saved)');
    const vikram = within(person('Vikram'));
    expect(vikram.getByText('Bootcamp sign-ups')).toBeInTheDocument();
    expect(vikram.getByText('0 of 12 · 0%')).toBeInTheDocument();
  });

  it('checks the target, takes collections in rupees, edits and deletes after a confirm', async () => {
    const user = userEvent.setup();
    await renderPreview(<TeamPage />, { path: '/?tab=targets' });
    await user.click(screen.getByRole('button', { name: 'Edit Collections for Priya' }));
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
    expect(within(person('Priya')).getByText('₹1,48,500 of ₹3,00,000 · 50%')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Changed in this preview (not saved)');

    await user.click(screen.getByRole('button', { name: 'Delete Leads converted for Priya' }));
    sheet = within(screen.getByRole('dialog', { name: 'Delete this target?' }));
    await user.click(sheet.getByRole('button', { name: 'Cancel' }));
    expect(within(person('Priya')).getByText('Leads converted')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete Leads converted for Priya' }));
    await user.click(screen.getByRole('button', { name: 'Delete target' }));
    expect(within(person('Priya')).queryByText('Leads converted')).not.toBeInTheDocument();
  });

  it('never calls /api and builds no outside link', async () => {
    const { fetchMock } = await renderPreview(<TeamPage />, { path: '/?tab=targets' });
    expectNoOutreach(fetchMock);
  });
});

describe('Team: KPI targets (owner)', () => {
  const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement;

  it('shows the seven targets of the month, revenue in rupees and an empty one for none', async () => {
    await renderPreview(<TeamPage />, { path: '/?tab=kpi' });
    expect(field('Revenue').value).toBe('600000');
    expect(field('New members').value).toBe('30');
    expect(field('Lead conversion').value).toBe('');
    expect(field('Average daily check-ins').value).toBe('120');
    expect(screen.getAllByRole('textbox')).toHaveLength(7);
  });

  it('copies last month, saves in the preview and says the overview tiles stay fixed', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await renderPreview(<TeamPage />, { path: '/?tab=kpi' });
    await user.click(screen.getByRole('button', { name: 'Copy from last month' }));
    expect(field('Revenue').value).toBe('550000');
    expect(field('Lead conversion').value).toBe('25');
    await user.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(screen.getByRole('status')).toHaveTextContent('Changed in this preview (not saved)');
    expect(
      screen.getByText('Overview tiles use fixed sample figures in this preview.'),
    ).toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });

  it('refuses a rate over 100 and a word, and clears a target when its box is emptied', async () => {
    const user = userEvent.setup();
    await renderPreview(<TeamPage />, { path: '/?tab=kpi' });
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
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('keeps each month separate and disables Copy when the month before has no targets', async () => {
    const user = userEvent.setup();
    await renderPreview(<TeamPage />, { path: '/?tab=kpi' });
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(field('Revenue').value).toBe('550000');
    expect(screen.getByRole('button', { name: 'Copy from last month' })).toBeDisabled();
  });
});

describe('Team: My targets (admin)', () => {
  it('shows only the admin own targets and no add or edit controls', async () => {
    await renderPreview(<TeamPage />, { role: 'admin', path: '/?tab=mine' });
    expect(
      within(screen.getByRole('tablist', { name: 'Team sections' }))
        .getAllByRole('tab')
        .map((x) => x.textContent),
    ).toEqual(['Tasks', 'My targets']);
    const mine = within(screen.getByRole('region', { name: 'My targets this month' }));
    expect(mine.getAllByRole('progressbar')).toHaveLength(3);
    expect(mine.getByText('3 of 8 · 38%')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add target' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Update progress' })).not.toBeInTheDocument();
  });

  it('an admin sees no KPI tab even when asked for it', async () => {
    await renderPreview(<TeamPage />, { role: 'admin', path: '/?tab=kpi' });
    expect(screen.getByRole('tab', { name: 'Tasks', selected: true })).toBeInTheDocument();
    expect(screen.queryByLabelText('Revenue')).not.toBeInTheDocument();
  });

  it('a custom target takes a progress figure and says it is not saved', async () => {
    const user = userEvent.setup();
    const owner = await renderPreview(<TeamPage />, { path: '/?tab=targets' });
    await user.click(screen.getByRole('button', { name: 'Add target' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Add target' }));
    await user.selectOptions(sheet.getByLabelText('What to count'), 'Custom target');
    await user.type(sheet.getByLabelText('Name of the target'), 'Desk audits');
    await user.type(sheet.getByLabelText('Target'), '10');
    await user.click(sheet.getByRole('button', { name: 'Add target' }));
    owner.unmount();

    await renderPreview(<TeamPage />, { role: 'admin', path: '/?tab=mine' });
    const input = screen.getByLabelText('Progress so far: Desk audits');
    await user.clear(input);
    await user.type(input, 'x');
    await user.click(screen.getByRole('button', { name: 'Update progress' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a whole number, 0 or more.');
    await user.clear(input);
    await user.type(input, '4');
    await user.click(screen.getByRole('button', { name: 'Update progress' }));
    expect(screen.getByRole('status')).toHaveTextContent('Changed in this preview (not saved)');
    expect(screen.getByText('4 of 10 · 40%')).toBeInTheDocument();
  });
});

describe('demo fixture', () => {
  it('has this month and last month, relative to the given day', () => {
    expect(sampleMonths('2026-12-18')).toEqual({ current: '2026-12', previous: '2026-11' });
    expect(sampleMonths('2027-01-03').previous).toBe(addMonths('2027-01', -1));
    const rows = demoStaffTargets('2026-12-18');
    expect(rows.filter((r) => r.month === '2026-12')).toHaveLength(9);
    expect(rows.find((r) => r.metric === 'collections')?.target).toBe(25_000_000);
    expect(demoKpiTargets('2026-12-18')[0]?.targets.lead_conversion).toBeNull();
  });
});
