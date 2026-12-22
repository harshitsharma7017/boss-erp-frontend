import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { calls, expectNoOutsideLinks, renderPreview } from '../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../test/render';
import { BOSS, PRIYA, teamApi } from '../../test/teamApi';
import TeamPage from './TeamPage';

afterEach(() => {
  vi.unstubAllGlobals();
});

const owner = (fake = teamApi(BOSS.id)) =>
  renderPreview(<TeamPage />, { role: 'owner', userId: BOSS.id, firstName: 'Boss', api: fake.api });
const admin = (fake = teamApi(PRIYA.id)) =>
  renderPreview(<TeamPage />, {
    role: 'admin',
    userId: PRIYA.id,
    firstName: 'Priya',
    api: fake.api,
  });

describe('Team page: Tasks', () => {
  it('shows the board with its three statuses from the API, with no sample tag', async () => {
    const user = userEvent.setup();
    await owner();
    expect(screen.getByRole('heading', { level: 1, name: 'Team' })).toBeInTheDocument();
    expect(screen.queryByText('Sample data')).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('tablist', { name: 'Team sections' }))
        .getAllByRole('tab')
        .map((x) => x.textContent),
    ).toEqual(['Tasks', 'Staff targets', 'KPI targets']);
    const tabs = await screen.findByRole('tablist', { name: 'Task status' });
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
    // Overdue comes from the server and is said in words.
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Done/ }));
    expect(screen.getByText('Restock shaker bottles')).toBeInTheDocument();
    expect(screen.getAllByText(/^Done /)).toHaveLength(2);
  });

  it('moves a task with PATCH and says it is saved', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await owner();
    await user.selectOptions(
      await screen.findByRole('combobox', { name: 'Move “Deep-clean the cardio zone” to' }),
      'Done',
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    expect(calls(fetchMock)).toContain('PATCH /admin/tasks/task-3');
    await user.click(screen.getByRole('tab', { name: /Done/ }));
    const panel = screen.getByRole('tabpanel', { name: /Done/ });
    expect(await within(panel).findByText('Deep-clean the cardio zone')).toBeInTheDocument();
  });

  it('adds a task from the sheet after checking the title', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await owner();
    await screen.findByRole('tablist', { name: 'Task status' });
    await user.click(screen.getByRole('button', { name: 'New task' }));
    const sheet = screen.getByRole('dialog', { name: 'New task' });
    await user.click(within(sheet).getByRole('button', { name: 'Add task' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Enter a title for the task.');
    await user.type(within(sheet).getByLabelText('Title'), 'Order new chalk');
    await user.selectOptions(within(sheet).getByLabelText('Assigned to'), 'Amit');
    await user.click(within(sheet).getByRole('button', { name: 'Add task' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Added');
    expect(await screen.findByText('Order new chalk')).toBeInTheDocument();
    expect(calls(fetchMock)).toContain('POST /admin/tasks');
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST' && init.body);
    expect(JSON.parse(String(post![1]!.body))).toMatchObject({
      title: 'Order new chalk',
      assigneeId: 'u-amit',
      clientId: expect.any(String),
    });
  });

  it('the owner can give a task to anyone on staff; an admin only to themself and the trainers', async () => {
    const user = userEvent.setup();
    const options = () =>
      within(screen.getByLabelText('Assigned to'))
        .getAllByRole('option')
        .map((o) => o.textContent);
    const { unmount } = await owner();
    await screen.findByRole('tablist', { name: 'Task status' });
    await user.click(screen.getByRole('button', { name: 'New task' }));
    await waitFor(() =>
      expect(options()).toEqual(['Boss', 'Priya', 'Rahul', 'Neha', 'Amit', 'Sana', 'Vikram']),
    );
    unmount();
    await admin();
    await screen.findByRole('tablist', { name: 'Task status' });
    await user.click(screen.getByRole('button', { name: 'New task' }));
    await waitFor(() =>
      expect(options()).toEqual(['Priya', 'Rahul', 'Neha', 'Amit', 'Sana', 'Vikram']),
    );
  });

  it('an admin edits and deletes only tasks they created; the owner any, asking before deleting', async () => {
    const user = userEvent.setup();
    const { unmount } = await admin();
    await user.click(await screen.findByRole('tab', { name: /In progress/ }));
    // Created by Priya herself.
    expect(screen.getByRole('button', { name: /^Delete “Check Diya/ })).toBeInTheDocument();
    // Created by the owner.
    expect(
      screen.queryByRole('button', { name: /^Delete “Call back Karan/ }),
    ).not.toBeInTheDocument();
    unmount();

    await owner();
    await user.click(
      await screen.findByRole('button', { name: 'Edit “Deep-clean the cardio zone”' }),
    );
    const sheet = screen.getByRole('dialog', { name: 'Edit task' });
    const title = within(sheet).getByLabelText('Title');
    await user.clear(title);
    await user.type(title, 'Deep-clean the stretching area');
    await user.click(within(sheet).getByRole('button', { name: 'Save task' }));
    expect(await screen.findByText('Deep-clean the stretching area')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Delete “Deep-clean the stretching area”' }),
    );
    const confirm = screen.getByRole('dialog', { name: 'Delete this task?' });
    expect(confirm).toHaveTextContent('“Deep-clean the stretching area” will be deleted.');
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('Deep-clean the stretching area')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Delete “Deep-clean the stretching area”' }),
    );
    await user.click(screen.getByRole('button', { name: 'Delete task' }));
    await waitFor(() =>
      expect(screen.queryByText('Deep-clean the stretching area')).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('status')).toHaveTextContent('Removed');
  });

  it("shows the server's reason when a write is refused", async () => {
    const user = userEvent.setup();
    const fake = teamApi(BOSS.id);
    fake.state.refuse = {
      prefix: '/admin/tasks',
      status: 403,
      message: 'You cannot change this task',
    };
    await owner(fake);
    await user.selectOptions(
      await screen.findByRole('combobox', { name: 'Move “Deep-clean the cardio zone” to' }),
      'Done',
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('You cannot change this task');
  });

  it('says so when the tasks cannot be loaded', async () => {
    await renderPreview(<TeamPage />, { role: 'owner', api: () => ({ status: 500, body: {} }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this. Try again.');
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
    await owner();
    await screen.findByRole('heading', { level: 2, name: 'Plan (3)' });
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Plan (3)',
      'In progress (2)',
      'Done (2)',
    ]);
    expect(screen.queryByRole('tablist', { name: 'Task status' })).not.toBeInTheDocument();
  });

  it('builds no outside link', async () => {
    const { fetchMock } = await owner();
    await screen.findByRole('tablist', { name: 'Task status' });
    expect(calls(fetchMock).every((c) => c.startsWith('GET '))).toBe(true);
    expectNoOutsideLinks();
  });
});

describe('Team route', () => {
  it.each(['owner', 'admin'] as const)('opens for the %s, listed under Business', async (role) => {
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

  it('opens with the preview flag off (it is a real page now)', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    mockFetch(asRole('owner'));
    renderApp('/admin/team');
    expect(await screen.findByRole('heading', { level: 1, name: 'Team' })).toBeInTheDocument();
    vi.unstubAllEnvs();
  });
});
