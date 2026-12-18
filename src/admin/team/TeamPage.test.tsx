import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, todayIst } from '../../lib/dates';
import { renderPreview, expectNoOutreach } from '../../preview/testing';
import { resetPreviewStores } from '../../preview/store';
import { asRole, mockFetch, renderApp } from '../../test/render';
import { demoTasks } from './demoData';
import TeamPage from './TeamPage';

afterEach(() => {
  resetPreviewStores();
  vi.unstubAllGlobals();
});

describe('Team page: Tasks', () => {
  it('shows the sample tag and the board with its three statuses', async () => {
    const user = userEvent.setup();
    await renderPreview(<TeamPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Team' })).toBeInTheDocument();
    expect(screen.getByText('Sample data')).toBeInTheDocument();
    expect(
      within(screen.getByRole('tablist', { name: 'Team sections' }))
        .getAllByRole('tab')
        .map((x) => x.textContent),
    ).toEqual(['Tasks', 'Staff targets', 'KPI targets']);
    const tabs = screen.getByRole('tablist', { name: 'Task status' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((x) => x.textContent),
    ).toEqual(['Plan3', 'In progress2', 'Done2']);
    const panel = screen.getByRole('tabpanel', { name: /Plan/ });
    expect(within(panel).getByText('Deep-clean the cardio zone')).toBeInTheDocument();
    expect(within(panel).getAllByText(/^Due /)).toHaveLength(3);
    await user.click(screen.getByRole('tab', { name: /In progress/ }));
    expect(screen.getByText("Check Diya's squat form")).toBeInTheDocument();
    expect(screen.getByText('Due today')).toBeInTheDocument();
    // Overdue is said in words.
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Done/ }));
    expect(screen.getByText('Restock shaker bottles')).toBeInTheDocument();
    expect(screen.getAllByText(/^Done /)).toHaveLength(2);
  });

  it('moves a task and says it is not saved; Done stamps a date, other statuses clear it', async () => {
    const user = userEvent.setup();
    await renderPreview(<TeamPage />);
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Move “Deep-clean the cardio zone” to' }),
      'Done',
    );
    expect(screen.getByRole('status')).toHaveTextContent('Changed in this preview (not saved)');
    await user.click(screen.getByRole('tab', { name: /Done/ }));
    const panel = screen.getByRole('tabpanel', { name: /Done/ });
    expect(within(panel).getByText('Deep-clean the cardio zone')).toBeInTheDocument();
    await user.selectOptions(
      within(panel).getByRole('combobox', { name: 'Move “Deep-clean the cardio zone” to' }),
      'Plan',
    );
    await user.click(screen.getByRole('tab', { name: /Plan/ }));
    expect(screen.getByText('Deep-clean the cardio zone')).toBeInTheDocument();
    expect(screen.queryByText(/^Done /)).not.toBeInTheDocument();
  });

  it('adds a task from the sheet after checking the title', async () => {
    const user = userEvent.setup();
    await renderPreview(<TeamPage />);
    await user.click(screen.getByRole('button', { name: 'New task' }));
    const sheet = screen.getByRole('dialog', { name: 'New task' });
    await user.click(within(sheet).getByRole('button', { name: 'Add task' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Enter a title for the task.');
    await user.type(within(sheet).getByLabelText('Title'), 'Order new chalk');
    await user.selectOptions(within(sheet).getByLabelText('Assigned to'), 'Amit');
    await user.click(within(sheet).getByRole('button', { name: 'Add task' }));
    expect(screen.getByRole('status')).toHaveTextContent('Added to this preview (not saved)');
    expect(screen.getByText('Order new chalk')).toBeInTheDocument();
    expect(screen.getAllByText('Assigned to Amit').length).toBeGreaterThan(0);
  });

  it('the owner can give a task to anyone; an admin only to themself and the trainers', async () => {
    const user = userEvent.setup();
    const { unmount } = await renderPreview(<TeamPage />, { role: 'owner' });
    await user.click(screen.getByRole('button', { name: 'New task' }));
    const options = (label: string) =>
      within(screen.getByLabelText(label))
        .getAllByRole('option')
        .map((o) => o.textContent);
    expect(options('Assigned to')).toEqual([
      'Boss',
      'Priya',
      'Rahul',
      'Neha',
      'Amit',
      'Sana',
      'Vikram',
    ]);
    unmount();
    await renderPreview(<TeamPage />, { role: 'admin' });
    await user.click(screen.getByRole('button', { name: 'New task' }));
    expect(options('Assigned to')).toEqual(['Priya', 'Rahul', 'Neha', 'Amit', 'Sana', 'Vikram']);
  });

  it('edits and deletes only tasks the viewer created, asking before deleting', async () => {
    const user = userEvent.setup();
    await renderPreview(<TeamPage />, { role: 'owner' });
    await user.click(screen.getByRole('tab', { name: /In progress/ }));
    // Created by Priya: the owner cannot edit or delete it.
    expect(screen.queryByRole('button', { name: /^Delete “Check Diya/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Plan/ }));
    await user.click(screen.getByRole('button', { name: 'Edit “Deep-clean the cardio zone”' }));
    const sheet = screen.getByRole('dialog', { name: 'Edit task' });
    const title = within(sheet).getByLabelText('Title');
    await user.clear(title);
    await user.type(title, 'Deep-clean the stretching area');
    await user.click(within(sheet).getByRole('button', { name: 'Save task' }));
    expect(screen.getByText('Deep-clean the stretching area')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Delete “Deep-clean the stretching area”' }),
    );
    const confirm = screen.getByRole('dialog', { name: 'Delete this task?' });
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('Deep-clean the stretching area')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Delete “Deep-clean the stretching area”' }),
    );
    await user.click(screen.getByRole('button', { name: 'Delete task' }));
    expect(screen.queryByText('Deep-clean the stretching area')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Removed from this preview (not saved)');
  });

  it('shows three columns with headings on a wide screen', async () => {
    vi.stubGlobal(
      'matchMedia',
      (query: string) =>
        ({
          matches: query.includes('min-width: 768px'),
          addEventListener() {},
          removeEventListener() {},
        }) as unknown as MediaQueryList,
    );
    await renderPreview(<TeamPage />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Plan (3)',
      'In progress (2)',
      'Done (2)',
    ]);
    expect(screen.queryByRole('tablist', { name: 'Task status' })).not.toBeInTheDocument();
  });

  it('never calls /api and builds no outside link', async () => {
    const { fetchMock } = await renderPreview(<TeamPage />);
    expectNoOutreach(fetchMock);
  });
});

describe('Team route', () => {
  it.each(['owner', 'admin'] as const)('opens for the %s', async (role) => {
    mockFetch(asRole(role));
    renderApp('/admin/team');
    expect(await screen.findByRole('heading', { level: 1, name: 'Team' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Team' }).length).toBeGreaterThan(0);
  });

  it.each(['trainer', 'member'] as const)('sends a %s back to their own home', async (role) => {
    mockFetch(asRole(role));
    const router = renderApp('/admin/team');
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(router.state.location.pathname).toBe(
      role === 'trainer' ? '/trainer/overview' : '/member/home',
    );
    expect(screen.queryByRole('heading', { name: 'Team' })).not.toBeInTheDocument();
  });
});

describe('demo fixture', () => {
  it('has seven tasks, one overdue, with dates relative to the given day', () => {
    const tasks = demoTasks('2026-12-18');
    expect(tasks).toHaveLength(7);
    expect(tasks.filter((t) => t.overdue).map((t) => t.dueOn)).toEqual(['2026-12-17']);
    expect(tasks.find((t) => t.status === 'plan' && t.assignee.firstName === 'Rahul')?.dueOn).toBe(
      addDays('2026-12-18', 6),
    );
    expect(demoTasks()[0]?.dueOn).toBe(todayIst());
  });
});
