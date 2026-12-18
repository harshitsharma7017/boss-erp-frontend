import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, todayIst } from '../../../lib/dates';
import { resetPreviewStores } from '../../../preview/store';
import { expectNoOutreach, renderPreview } from '../../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { demoMyWork } from './demoData';
import MyWorkPage from './MyWorkPage';

afterEach(() => {
  resetPreviewStores();
  vi.unstubAllGlobals();
});

const section = (name: string) => within(screen.getByRole('region', { name }));

describe('Trainer My work', () => {
  it('shows the sample tag, the month targets with bars and no money', async () => {
    await renderPreview(<MyWorkPage />, { role: 'trainer' });
    expect(screen.getByRole('heading', { level: 1, name: 'My work' })).toBeInTheDocument();
    expect(screen.getByText('Sample data')).toBeInTheDocument();
    const targets = section('Targets this month');
    expect(targets.getByText('27 of 25 · 108%')).toBeInTheDocument();
    expect(targets.getByRole('progressbar', { name: 'Active clients' })).toHaveAttribute(
      'aria-valuetext',
      '27 of 25, 108 percent',
    );
    expect(targets.getByText('PT sessions delivered')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('₹');
  });

  it('groups the tasks by status and shows who gave them and when they are due', async () => {
    await renderPreview(<MyWorkPage />, { role: 'trainer' });
    const tasks = section('My tasks');
    expect(tasks.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Plan (1)',
      'In progress (1)',
      'Done (1)',
    ]);
    expect(tasks.getByText('Plan January HYROX bootcamp batch')).toBeInTheDocument();
    expect(tasks.getByText('Due today')).toBeInTheDocument();
    expect(tasks.getByText('Added by Priya')).toBeInTheDocument();
    expect(tasks.getByText(/^Done [A-Z][a-z]{2} \d/)).toBeInTheDocument();
  });

  it('moves a task between statuses and says it is not saved', async () => {
    const user = userEvent.setup();
    await renderPreview(<MyWorkPage />, { role: 'trainer' });
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Move “Plan January HYROX bootcamp batch” to' }),
      'Done',
    );
    expect(screen.getByRole('status')).toHaveTextContent('Changed in this preview (not saved)');
    const tasks = section('My tasks');
    expect(tasks.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'In progress (1)',
      'Done (2)',
    ]);
  });

  it('updates a custom target by hand, but not a counted one', async () => {
    const user = userEvent.setup();
    await renderPreview(<MyWorkPage />, { role: 'trainer' });
    expect(screen.getAllByRole('button', { name: 'Update progress' })).toHaveLength(1);
    const input = screen.getByLabelText('Progress so far: PT sessions delivered');
    await user.clear(input);
    await user.type(input, '-3');
    await user.click(screen.getByRole('button', { name: 'Update progress' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a whole number, 0 or more.');
    await user.clear(input);
    await user.type(input, '30');
    await user.click(screen.getByRole('button', { name: 'Update progress' }));
    expect(screen.getByRole('status')).toHaveTextContent('Changed in this preview (not saved)');
    expect(section('Targets this month').getByText('30 of 40 · 75%')).toBeInTheDocument();
  });

  it('never calls /api and builds no outside link', async () => {
    const { fetchMock } = await renderPreview(<MyWorkPage />, { role: 'trainer' });
    expectNoOutreach(fetchMock);
  });
});

describe('My work route', () => {
  it('opens for a trainer, with My work in the Coming soon section', async () => {
    mockFetch(asRole('trainer'));
    renderApp('/trainer/work');
    expect(await screen.findByRole('heading', { level: 1, name: 'My work' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'My work' }).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Coming soon').length).toBeGreaterThan(0);
  });

  it.each([
    ['owner', '/admin/overview'],
    ['admin', '/admin/overview'],
    ['member', '/member/home'],
  ] as const)('sends a %s to %s', async (role, to) => {
    mockFetch(asRole(role));
    const router = renderApp('/trainer/work');
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(router.state.location.pathname).toBe(to);
  });
});

describe('demo fixture', () => {
  it('has two targets (one custom) and three tasks, dated from the given day', () => {
    const w = demoMyWork('2026-12-18');
    expect(w.month).toBe('2026-12');
    expect(w.targets.map((x) => x.metric)).toEqual(['active_clients', 'custom']);
    expect(w.tasks.map((x) => x.status)).toEqual(['plan', 'in_progress', 'done']);
    expect(w.tasks[0]?.dueOn).toBe(addDays('2026-12-18', 6));
    expect(demoMyWork().tasks[1]?.dueOn).toBe(todayIst());
  });
});
