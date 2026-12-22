import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { todayIst } from '../../../lib/dates';
import { calls, expectNoOutsideLinks, renderPreview } from '../../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { PRIYA, RAHUL, teamApi } from '../../../test/teamApi';
import MyWorkPage from './MyWorkPage';

afterEach(() => {
  vi.unstubAllGlobals();
});

const section = (name: string) => within(screen.getByRole('region', { name }));

/** Rahul: active clients and a custom target, and one task in each status. */
function rahul() {
  const fake = teamApi(RAHUL.id);
  const base = fake.state.tasks.find((x) => x.assignee.id === RAHUL.id)!;
  fake.state.tasks.push(
    {
      ...base,
      id: 'task-r2',
      title: 'Review Kabir’s plan',
      createdBy: PRIYA,
      status: 'in_progress',
      dueOn: todayIst(),
    },
    {
      ...base,
      id: 'task-r3',
      title: 'Clean the kettlebells',
      status: 'done',
      dueOn: null,
      doneAt: `${todayIst()}T05:00:00.000Z`,
    },
  );
  return fake;
}
const open = (fake = rahul()) =>
  renderPreview(<MyWorkPage />, { role: 'trainer', userId: RAHUL.id, api: fake.api });

describe('Trainer My work', () => {
  it('shows the month targets from /staff/me/work with bars and no money', async () => {
    const { fetchMock } = await open();
    expect(await screen.findByText('27 of 25 · 108%')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'My work' })).toBeInTheDocument();
    expect(screen.queryByText('Sample data')).not.toBeInTheDocument();
    expect(calls(fetchMock)).toEqual(['GET /staff/me/work']);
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
    await open();
    await screen.findByText('27 of 25 · 108%');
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

  it('moves a task with its own endpoint and says it is saved', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await open();
    await user.selectOptions(
      await screen.findByRole('combobox', { name: 'Move “Plan January HYROX bootcamp batch” to' }),
      'Done',
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    expect(calls(fetchMock)).toContain('POST /staff/me/tasks/task-4/status');
    await waitFor(() =>
      expect(
        section('My tasks')
          .getAllByRole('heading', { level: 3 })
          .map((h) => h.textContent),
      ).toEqual(['In progress (1)', 'Done (2)']),
    );
  });

  it('updates a custom target by hand, but not a counted one', async () => {
    const user = userEvent.setup();
    await open();
    const input = await screen.findByLabelText('Progress so far: PT sessions delivered');
    expect(screen.getAllByRole('button', { name: 'Update progress' })).toHaveLength(1);
    await user.clear(input);
    await user.type(input, '-3');
    await user.click(screen.getByRole('button', { name: 'Update progress' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a whole number, 0 or more.');
    await user.clear(input);
    await user.type(input, '30');
    await user.click(screen.getByRole('button', { name: 'Update progress' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    expect(await section('Targets this month').findByText('30 of 40 · 75%')).toBeInTheDocument();
  });

  it('says so when the work cannot be loaded, and builds no outside link', async () => {
    await renderPreview(<MyWorkPage />, { role: 'trainer', api: () => ({ status: 500 }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this. Try again.');
    expectNoOutsideLinks();
  });
});

describe('My work route', () => {
  it('opens for a trainer, with My work in the trainer section, also with the preview flag off', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    mockFetch(asRole('trainer'));
    renderApp('/trainer/work');
    expect(await screen.findByRole('heading', { level: 1, name: 'My work' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'My work' }).length).toBeGreaterThan(0);
    expect(screen.queryByText('Coming soon')).not.toBeInTheDocument();
    vi.unstubAllEnvs();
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
