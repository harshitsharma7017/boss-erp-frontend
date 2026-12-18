import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDate, addDays, todayIst } from '../../../lib/dates';
import { expectNoOutreach, renderPreview } from '../../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { demoSampleAlerts } from './demoData';
import SampleAlerts from './SampleAlerts';

afterEach(() => vi.unstubAllGlobals());

const empty = {
  'GET /api/notifications?limit=20': () => ({
    body: { items: [], nextCursor: null, unreadCount: 0 },
  }),
};

describe('Sample alerts', () => {
  it('lists the three member samples as plain text, tagged as sample data', async () => {
    const { fetchMock } = await renderPreview(<SampleAlerts />, {
      role: 'member',
      firstName: 'Aarav',
    });
    const block = within(screen.getByText('Coming soon: sample alerts').closest('details')!);
    expect(block.getByText('Sample data')).toBeInTheDocument();
    expect(
      block.getByText('We missed you, Aarav: 3 days since your last visit. See you today?'),
    ).toBeInTheDocument();
    expect(block.getByText('You earned Protein pro')).toBeInTheDocument();
    expect(block.getByText('You reached Level 7')).toBeInTheDocument();
    expect(block.queryAllByRole('button')).toHaveLength(0);
    expect(block.queryAllByRole('link')).toHaveLength(0);
    expect(block.queryByText('Unread')).not.toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });

  it('lists the trainer samples with dates relative to today', async () => {
    await renderPreview(<SampleAlerts />, { role: 'trainer' });
    const today = todayIst();
    expect(
      screen.getByText(
        `Kabir has not checked in for 4 days (last visit ${formatDate(addDays(today, -4), 'en')})`,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `Shift change on ${formatDate(addDays(today, 1), 'en')}: Evening 16:00–22:00. Will also come on WhatsApp once connected.`,
      ),
    ).toBeInTheDocument();
    expect(demoSampleAlerts('trainer', 'X')).toHaveLength(2);
  });
});

describe('Alerts page with samples', () => {
  it('shows the collapsed sample block below the real list for a member', async () => {
    const user = userEvent.setup();
    mockFetch({ ...asRole('member'), ...empty });
    renderApp('/member/notifications');
    const summary = await screen.findByText('Coming soon: sample alerts');
    const details = summary.closest('details')!;
    expect(details).not.toHaveAttribute('open');
    await user.click(summary);
    expect(details).toHaveAttribute('open');
    expect(await screen.findByText('You reached Level 7')).toBeInTheDocument();
  });

  it('shows no sample block when the preview flag is off', async () => {
    vi.stubEnv('DEV', false);
    mockFetch({ ...asRole('trainer'), ...empty });
    renderApp('/trainer/notifications');
    await screen.findByText(/No notifications|Nothing/i);
    expect(screen.queryByText('Coming soon: sample alerts')).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });
});
