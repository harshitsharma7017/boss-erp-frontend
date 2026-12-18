import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { thisWeekStart, todayIst } from '../../lib/dates';
import { expectNoOutreach, renderPreview } from '../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../test/render';
import { rosterWeek } from '../../test/rosterFixtures';
import KpiTiles from './KpiTiles';
import { demoKpis } from './kpiDemoData';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const tile = (name: string) => within(screen.getByText(name).closest('li')!);

describe('KpiTiles', () => {
  it('shows each main figure against its target, with a status in words', async () => {
    await renderPreview(<KpiTiles />);
    expect(
      screen.getByRole('heading', { level: 2, name: /^This month vs target · .+ so far$/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('Sample data')).toBeInTheDocument();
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
    const { fetchMock } = await renderPreview(<KpiTiles />);
    expect(screen.getByRole('link', { name: 'Set targets' })).toHaveAttribute(
      'href',
      '/admin/team?tab=kpi',
    );
    expectNoOutreach(fetchMock);
  });
});

describe('Overview integration', () => {
  const WEEK = thisWeekStart();
  const data = {
    [`GET /api/roster?week=${WEEK}`]: () => ({ body: { ...rosterWeek(), weekStart: WEEK } }),
    [`GET /api/attendance?date=${todayIst()}`]: () => ({ body: { date: todayIst(), rows: [] } }),
    'GET /api/requests?status=pending': () => ({ body: { requests: [] } }),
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

  it('shows nothing when the preview flag is off', async () => {
    vi.stubEnv('DEV', false);
    mockFetch({ ...asRole('owner'), ...data });
    renderApp('/admin/overview');
    await screen.findByRole('region', { name: 'Attention required' });
    expect(screen.queryByText(/This month vs target/)).not.toBeInTheDocument();
  });
});

describe('demo fixture', () => {
  it('has the seven tiles of the plan, in the planned order', () => {
    const k = demoKpis('2026-12-18');
    expect(k.month).toBe('2026-12');
    expect(k.tiles.map((x) => [x.kpi, x.actual, x.target, x.status])).toEqual([
      ['revenue', 36_240_000, 60_000_000, 'on_track'],
      ['new_members', 14, 30, 'behind'],
      ['renewal_rate', 64, 70, 'behind'],
      ['active_members', 231, 220, 'on_track'],
      ['avg_daily_checkins', 126.4, 120, 'on_track'],
      ['lead_conversion', 18, null, 'no_target'],
      ['collection_rate', 86, 90, 'behind'],
    ]);
  });
});
