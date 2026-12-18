import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, formatDate, todayIst } from '../../lib/dates';
import { expectNoOutreach, renderPreview } from '../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../test/render';
import StaffCodePreviewPage from './StaffCodePreviewPage';

afterEach(() => vi.unstubAllGlobals());

describe('Staff code preview', () => {
  it('shows a sample code, the static scan result and the line about the wall QR', async () => {
    const { fetchMock } = await renderPreview(<StaffCodePreviewPage />, { role: 'owner' });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Staff check-in (preview)' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Sample data')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Sample code, not valid for entry' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Trainers keep scanning the wall QR until this is live.'),
    ).toBeInTheDocument();
    const panel = within(screen.getByRole('region', { name: 'When a member shows their pass' }));
    expect(panel.getByText('Aarav')).toBeInTheDocument();
    expect(panel.getByText('Gym, 3 months')).toBeInTheDocument();
    expect(
      panel.getByText(`Active until ${formatDate(addDays(todayIst(), 25), 'en')}`),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Exit to Attendance' })).toHaveAttribute(
      'href',
      '/admin/attendance',
    );
    expectNoOutreach(fetchMock);
  });

  it('opens the Not sent sheet for Scan member pass and Allow entry, and records nothing', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await renderPreview(<StaffCodePreviewPage />, { role: 'admin' });
    await user.click(screen.getByRole('button', { name: 'Scan member pass' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Not sent' }));
    expect(dialog.getByText(/open the camera and record the member's entry/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Allow entry' }));
    expect(screen.getByRole('dialog', { name: 'Not sent' })).toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });
});

describe('Staff code preview route', () => {
  it.each(['owner', 'admin'] as const)(
    'opens full screen for the %s, outside the app shell',
    async (role) => {
      mockFetch(asRole(role));
      renderApp('/admin/staff-code-preview');
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Staff check-in (preview)' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument();
    },
  );

  it.each(['trainer', 'member'] as const)('sends a %s back to their own home', async (role) => {
    mockFetch(asRole(role));
    const router = renderApp('/admin/staff-code-preview');
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(router.state.location.pathname).toBe(
      role === 'trainer' ? '/trainer/overview' : '/member/home',
    );
  });
});
