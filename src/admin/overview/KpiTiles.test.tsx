import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { thisWeekStart, todayIst } from '../../lib/dates';
import { calls, expectNoOutsideLinks, renderPreview } from '../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../test/render';
import { rosterWeek } from '../../test/rosterFixtures';
import { teamApi, teamKpis } from '../../test/teamApi';
import KpiTiles from './KpiTiles';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const tile = (name: string) => within(screen.getByText(name).closest('li')!);

describe('KpiTiles', () => {
  it('shows each main figure from the API against its target, with a status in words', async () => {
    const { fetchMock } = await renderPreview(<KpiTiles />, { api: teamApi().api });
    expect(
      await screen.findByRole('heading', { level: 2, name: /^This month vs target · .+ so far$/ }),
    ).toBeInTheDocument();
    expect(calls(fetchMock)).toEqual(['GET /admin/analytics/kpis']);
    expect(screen.queryByText('Sample data')).not.toBeInTheDocument();
    expect(screen.getByText(/^58% of .+ has passed$/)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(7);

    const revenue = tile('Revenue');
    expect(revenue.getByText('₹3,62,400')).toBeInTheDocument();
    expect(revenue.getByText('of ₹6,00,000')).toBeInTheDocument();
    expect(revenue.getByText('On track')).toBeInTheDocument();
    const members = tile('New members');
    expect(members.getByText('14')).toBeInTheDocument();
    expect(members.getByText('of 30')).toBeInTheDocument();
    expect(members.getByText('Behind')).toBeInTheDocument();
    expect(tile('Renewal rate').getByText('64%')).toBeInTheDocument();
    expect(tile('Average daily check-ins').getByText('126.4 / day')).toBeInTheDocument();
    expect(tile('Average daily check-ins').getByText('of 120 / day')).toBeInTheDocument();
    // No target: said in words and no "of".
    const lead = tile('Lead conversion');
    expect(lead.getByText('No target')).toBeInTheDocument();
    expect(lead.queryByText(/^of /)).not.toBeInTheDocument();
    expect(screen.getAllByText('On track')).toHaveLength(3);
    expect(screen.getAllByText('Behind')).toHaveLength(3);
  });

  it('links to the KPI targets tab, without any outside link', async () => {
    await renderPreview(<KpiTiles />, { api: teamApi().api });
    expect(await screen.findByRole('link', { name: 'Set targets' })).toHaveAttribute(
      'href',
      '/admin/team?tab=kpi',
    );
    expectNoOutsideLinks();
  });

  it('shows nothing (and no error over the Overview) when the figures cannot be loaded', async () => {
    const { fetchMock } = await renderPreview(<KpiTiles />, {
      api: () => ({ status: 500, body: {} }),
    });
    await waitFor(() => expect(calls(fetchMock)).toEqual(['GET /admin/analytics/kpis']));
    expect(screen.queryByText(/This month vs target/)).not.toBeInTheDocument();
  });
});

describe('Overview integration', () => {
  const WEEK = thisWeekStart();
  const data = {
    [`GET /api/roster?week=${WEEK}`]: () => ({ body: { ...rosterWeek(), weekStart: WEEK } }),
    [`GET /api/attendance?date=${todayIst()}`]: () => ({ body: { date: todayIst(), rows: [] } }),
    'GET /api/requests?status=pending': () => ({ body: { requests: [] } }),
    'GET /api/admin/analytics/kpis': () => ({ body: teamKpis() }),
  };

  it('the owner Overview starts with the section; the admin Overview is unchanged', async () => {
    mockFetch({ ...asRole('owner'), ...data });
    renderApp('/admin/overview');
    const region = await screen.findByRole('region', { name: /^This month vs target/ });
    expect(region).toBeInTheDocument();
    const headings = screen.getAllByRole('heading', { level: 2 });
    expect(headings[0]).toBe(within(region).getByRole('heading', { level: 2 }));
  });

  it('shows nothing to an admin', async () => {
    mockFetch({ ...asRole('admin'), ...data });
    renderApp('/admin/overview');
    await screen.findByRole('region', { name: 'Attention required' });
    expect(screen.queryByText(/This month vs target/)).not.toBeInTheDocument();
  });

  it('shows the tiles with the preview flag off (they are real now)', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    mockFetch({ ...asRole('owner'), ...data });
    renderApp('/admin/overview');
    expect(
      await screen.findByRole('region', { name: /^This month vs target/ }),
    ).toBeInTheDocument();
  });
});
