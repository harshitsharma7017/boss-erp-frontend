import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../test/render';

afterEach(() => vi.unstubAllGlobals());

const report = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  targetType: 'member',
  target: { id: 'a1', firstName: 'Aarav', role: 'member' },
  targetProfile: { usualSlot: '18:30', goal: 'muscle_gain', bio: 'Push pull legs' },
  reporter: { id: 'k1', firstName: 'Kabir', role: 'member' },
  reason: 'harassment',
  note: 'Kept messaging after I said no',
  context: 'match',
  status: 'open',
  action: null,
  createdAt: '2026-12-11T06:00:00.000Z',
  reviewedAt: null,
  reviewedBy: null,
  reviewNote: null,
  openReportsOnTarget: 2,
  ...over,
});

type H = (url: string, init?: RequestInit) => { status?: number; body: unknown };
const base = (role: 'owner' | 'admin', extra: Record<string, H> = {}) => ({
  ...asRole(role),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'GET /api/admin/reports/open-count': () => ({ body: { count: 1 } }),
  'GET /api/admin/reports?status=open&targetType=member': () => ({
    body: { reports: [report()], nextCursor: null },
  }),
  ...extra,
});
const posted = (f: ReturnType<typeof mockFetch>, path: string) =>
  f.mock.calls
    .filter(([u, i]) => String(u) === path && i?.method === 'POST')
    .map(([, i]) => (i?.body ? JSON.parse(String(i.body)) : undefined));

describe('Moderation (B-09)', () => {
  it('shows the report with first names, reason, context, open count and the profile snapshot', async () => {
    mockFetch(base('admin'));
    renderApp('/admin/moderation');
    expect(await screen.findByRole('heading', { name: 'Aarav' })).toBeInTheDocument();
    expect(screen.getByText('Harassment')).toBeInTheDocument();
    expect(screen.getByText(/Reported by Kabir/)).toBeInTheDocument();
    expect(screen.getByText(/From a match/)).toBeInTheDocument();
    expect(screen.getByText(/2 open reports on this member/)).toBeInTheDocument();
    expect(screen.getByText('Kept messaging after I said no')).toBeInTheDocument();
    expect(screen.getByText('Push pull legs')).toBeInTheDocument();
    expect(screen.getByText('Muscle gain')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/@|\+91|\b[6-9]\d{9}\b/);
  });

  it('the nav carries the open count for the owner and admin', async () => {
    mockFetch(base('owner'));
    renderApp('/admin/moderation');
    const link = await screen.findByRole('link', { name: 'Moderation, 1 open' });
    expect(link).toHaveAttribute('href', '/admin/moderation');
  });

  it('dismiss opens a sheet with a note and posts it', async () => {
    const f = mockFetch(
      base('admin', {
        'POST /api/admin/reports/r1/dismiss': () => ({
          body: { report: report({ status: 'dismissed' }) },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/moderation');
    await user.click(await screen.findByRole('button', { name: 'Dismiss' }));
    const dialog = await screen.findByRole('dialog', { name: 'Dismiss report' });
    await user.type(
      within(dialog).getByLabelText('Note for the record (optional)'),
      'Not a violation',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Dismiss' }));
    expect(await screen.findByText('Report updated.')).toBeInTheDocument();
    expect(posted(f, '/api/admin/reports/r1/dismiss')[0]).toEqual({ note: 'Not a violation' });
  });

  it('take action can remove the member from Gym Buddy', async () => {
    const f = mockFetch(
      base('owner', {
        'POST /api/admin/reports/r1/action': () => ({
          body: { report: report({ status: 'actioned', action: 'buddy_restricted' }) },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/moderation');
    await user.click(await screen.findByRole('button', { name: 'Take action' }));
    const dialog = await screen.findByRole('dialog', { name: 'Take action on Aarav' });
    await user.click(within(dialog).getByRole('checkbox', { name: 'Remove from Gym Buddy' }));
    await user.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(posted(f, '/api/admin/reports/r1/action')[0]).toEqual({ restrictBuddy: true }),
    );
  });

  it('suspend account asks for confirmation before calling the existing endpoint', async () => {
    const f = mockFetch(
      base('owner', { 'POST /api/users/a1/suspend': () => ({ body: { user: {} } }) }),
    );
    const user = userEvent.setup();
    renderApp('/admin/moderation');
    await user.click(await screen.findByRole('button', { name: 'Take action' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Suspend account' }));
    expect(within(dialog).getByText("Suspend Aarav's account?")).toBeInTheDocument();
    expect(posted(f, '/api/users/a1/suspend')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Suspend account' }));
    expect(await screen.findByText('Account suspended.')).toBeInTheDocument();
    expect(posted(f, '/api/users/a1/suspend')).toHaveLength(1);
  });

  it('shows the already-reviewed error', async () => {
    mockFetch(
      base('admin', {
        'POST /api/admin/reports/r1/dismiss': () => ({
          status: 409,
          body: { error: { code: 'report_not_open', message: 'x' } },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/moderation');
    await user.click(await screen.findByRole('button', { name: 'Dismiss' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Dismiss' }));
    expect(
      await within(dialog).findByText('Someone already reviewed this report.'),
    ).toBeInTheDocument();
  });

  it('actioned tab lists reviewed reports; empty and error states', async () => {
    mockFetch(
      base('admin', {
        'GET /api/admin/reports?status=actioned&targetType=member': () => ({
          body: {
            reports: [
              report({
                status: 'actioned',
                action: 'buddy_restricted',
                reviewedBy: { id: 'x', firstName: 'Priya', role: 'admin' },
                reviewNote: 'Warned',
              }),
            ],
            nextCursor: null,
          },
        }),
        'GET /api/admin/reports?status=dismissed&targetType=member': () => ({
          status: 500,
          body: {},
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/moderation');
    await user.click(await screen.findByRole('tab', { name: 'Actioned' }));
    expect(await screen.findByText(/Removed from Gym Buddy/)).toBeInTheDocument();
    expect(screen.getByText(/Reviewed by Priya/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Take action' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Dismissed' }));
    expect(await screen.findByText('Could not load reports.')).toBeInTheDocument();
  });

  it('empty open queue', async () => {
    mockFetch(
      base('admin', {
        'GET /api/admin/reports?status=open&targetType=member': () => ({
          body: { reports: [], nextCursor: null },
        }),
      }),
    );
    renderApp('/admin/moderation');
    expect(await screen.findByText('No open reports.')).toBeInTheDocument();
  });

  it('trainers and members cannot open Moderation', async () => {
    mockFetch(asRole('trainer'));
    const router = renderApp('/admin/moderation');
    await waitFor(() => expect(router.state.location.pathname).toBe('/trainer/overview'));
  });
});

describe('Member details: unrestrict', () => {
  it('offers Allow Gym Buddy again for a restricted member', async () => {
    const member = {
      id: 'a1',
      firstName: 'Aarav',
      email: 'aarav@boss.local',
      phone: null,
      role: 'member',
      status: 'active',
      mustChangePassword: false,
      createdAt: '2026-12-10T00:00:00.000Z',
      memberDetails: {
        gender: 'male',
        dateOfBirth: '1995-05-05',
        womenOnlyVerified: false,
        buddyRestricted: true,
        buddyOptedIn: false,
      },
    };
    const f = mockFetch({
      ...asRole('admin'),
      'GET /api/users': () => ({ body: { users: [member] } }),
      'POST /api/admin/buddy/a1/unrestrict': () => ({ body: null }),
    });
    const user = userEvent.setup();
    renderApp('/admin/users');
    await user.click(await screen.findByRole('button', { name: /Member details/ }));
    await user.click(await screen.findByRole('button', { name: 'Allow Gym Buddy again' }));
    expect(await screen.findByText('Gym Buddy allowed again.')).toBeInTheDocument();
    expect(posted(f, '/api/admin/buddy/a1/unrestrict')).toHaveLength(1);
  });
});
