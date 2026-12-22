import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { todayIst } from '../lib/dates';
import { asRole, mockFetch, renderApp } from '../test/render';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const attendance = (role: 'owner' | 'admin') => ({
  ...asRole(role),
  [`GET /api/attendance?date=${todayIst()}`]: () => ({
    body: { date: todayIst(), rows: [] },
  }),
});

describe('one-line links on real pages', () => {
  it('Attendance Trainers tab links to the staff check-in screen, also with the flag off', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    mockFetch(attendance('owner'));
    renderApp('/admin/attendance');
    expect(await screen.findByRole('link', { name: 'Open staff check-in screen' })).toHaveAttribute(
      'href',
      '/admin/staff-check-in',
    );
  });

  it('Attendance has no such link on the Members tab', async () => {
    mockFetch(attendance('admin'));
    renderApp('/admin/attendance?tab=members');
    await screen.findByRole('tab', { name: /Members/ });
    expect(
      screen.queryByRole('link', { name: 'Open staff check-in screen' }),
    ).not.toBeInTheDocument();
  });

  it('member Check in links to the entry pass, also with the preview flag off', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    mockFetch(asRole('member'));
    renderApp('/member/check-in');
    expect(await screen.findByRole('link', { name: 'My entry pass' })).toHaveAttribute(
      'href',
      '/member/pass',
    );
  });
});
