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

describe('one-line preview links on real pages', () => {
  it('Attendance Trainers tab links to the staff code preview', async () => {
    mockFetch(attendance('owner'));
    renderApp('/admin/attendance');
    expect(
      await screen.findByRole('link', { name: 'Preview rotating staff code' }),
    ).toHaveAttribute('href', '/admin/staff-code-preview');
  });

  it('Attendance has no such link on the Members tab or with the flag off', async () => {
    mockFetch(attendance('admin'));
    renderApp('/admin/attendance?tab=members');
    await screen.findByRole('tab', { name: /Members/ });
    expect(
      screen.queryByRole('link', { name: 'Preview rotating staff code' }),
    ).not.toBeInTheDocument();
  });

  it('Attendance has no link when the preview flag is off', async () => {
    vi.stubEnv('DEV', false);
    mockFetch(attendance('owner'));
    renderApp('/admin/attendance');
    await screen.findByRole('tab', { name: /Trainers/ });
    expect(
      screen.queryByRole('link', { name: 'Preview rotating staff code' }),
    ).not.toBeInTheDocument();
  });

  it('member Check in links to the entry pass, and not with the flag off', async () => {
    mockFetch(asRole('member'));
    renderApp('/member/check-in');
    expect(await screen.findByRole('link', { name: 'My entry pass (preview)' })).toHaveAttribute(
      'href',
      '/member/pass',
    );
  });

  it('member Check in has no entry pass link when the preview flag is off', async () => {
    vi.stubEnv('DEV', false);
    mockFetch(asRole('member'));
    renderApp('/member/check-in');
    await screen.findByRole('button', { name: 'Scan the code' });
    expect(screen.queryByRole('link', { name: 'My entry pass (preview)' })).not.toBeInTheDocument();
  });
});
