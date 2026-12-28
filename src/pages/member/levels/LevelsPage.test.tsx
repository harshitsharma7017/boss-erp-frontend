import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, formatDate, todayIst } from '../../../lib/dates';
import { calls, expectNoOutsideLinks, renderPreview, type FakeApi } from '../../../preview/testing';
import { myLevels } from '../../../test/levelsApi';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import LevelsPage from './LevelsPage';
import XpLinkCard from './XpLinkCard';

afterEach(() => {
  vi.unstubAllGlobals();
});

const board = () => within(screen.getByRole('region', { name: 'Leaderboard' }));
const levelsApi =
  (data = myLevels()): FakeApi =>
  (method, url) =>
    method === 'GET' && url === '/members/me/levels' ? { body: data } : undefined;
const open = async (data = myLevels()) => {
  const r = await renderPreview(<LevelsPage />, { role: 'member', api: levelsApi(data) });
  await screen.findByRole('heading', { name: 'Level 7' });
  return r;
};

describe('Member levels', () => {
  it('shows the level with progress inside it, the XP rules and the recent XP, without a notice', async () => {
    const { fetchMock } = await open();
    expect(calls(fetchMock)).toEqual(['GET /members/me/levels']);
    expect(screen.getByRole('heading', { level: 1, name: 'Levels' })).toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(screen.getByText('2,340 XP')).toBeInTheDocument();
    expect(screen.getAllByText('660 XP to Level 8').length).toBeGreaterThan(0);
    // 240 of the 900 XP between level 7 (2,100) and level 8 (3,000).
    const bar = screen.getByRole('progressbar', { name: 'XP progress' });
    expect(bar).toHaveAttribute('aria-valuenow', '240');
    expect(bar).toHaveAttribute('aria-valuemax', '900');
    const rules = within(screen.getByRole('region', { name: 'How you earn XP' }));
    expect(rules.getAllByRole('listitem')).toHaveLength(6);
    expect(rules.getByText('Each meal logged (up to 3 a day)')).toBeInTheDocument();
    expect(rules.getByText('A measurement (up to 1 a week)')).toBeInTheDocument();
    expect(rules.getByText(/Completing a challenge/).closest('li')).toHaveTextContent(
      'Coming later',
    );
    const recent = within(screen.getByRole('region', { name: 'Recent XP' }));
    expect(recent.getAllByRole('listitem')).toHaveLength(5);
    expect(recent.getByText('Badge: Protein pro')).toBeInTheDocument();
    expect(recent.getByText('Dinner logged')).toBeInTheDocument();
    expect(recent.getAllByText('Today')).toHaveLength(2);
    expect(recent.getByText(formatDate(addDays(todayIst(), -2), 'en'))).toBeInTheDocument();
    expectNoOutsideLinks();
  });

  it('puts the top three on a podium (first in the middle, crowned) and lists the rest from 4', async () => {
    await open();
    const [podium, rest] = board().getAllByRole('list');
    const places = within(podium!).getAllByRole('listitem');
    // Rank order in the DOM for screen readers; CSS moves first place to the middle.
    expect(places.map((p) => p.dataset.place)).toEqual(['1', '2', '3']);
    expect(places[0]).toHaveTextContent('Kabir');
    expect(places[0]).toHaveTextContent('1,180 XP');
    expect(places[0]!.querySelector('svg')).not.toBeNull(); // the crown
    expect(places[1]).toHaveTextContent('Aarav');
    expect(rest).toHaveAttribute('start', '4');
    expect(within(rest!).getAllByRole('listitem')).toHaveLength(1);
  });

  it('shows no podium with fewer than three ranked members', async () => {
    const data = myLevels();
    data.leaderboard.month.entries = data.leaderboard.month.entries.slice(0, 2);
    await open(data);
    expect(board().getAllByRole('list')).toHaveLength(1);
    expect(board().getAllByRole('listitem')).toHaveLength(2);
  });

  it('marks the member in words, hides names the club hides, and shows their own row after the top ten', async () => {
    const user = userEvent.setup();
    await open();
    let rows = board().getAllByRole('listitem');
    expect(rows).toHaveLength(4);
    expect(rows[1]).toHaveTextContent('Aarav');
    expect(rows[1]).toHaveTextContent('You');
    expect(rows[3]).toHaveTextContent('A member');
    expect(board().getAllByText('You')).toHaveLength(1);
    await user.click(board().getByRole('tab', { name: 'All time' }));
    rows = board().getAllByRole('listitem');
    expect(rows).toHaveLength(11);
    expect(rows[10]).toHaveTextContent('12');
    expect(rows[10]).toHaveTextContent('You');
    expect(rows[10]).toHaveTextContent('Level 7');
    // First names and XP only: no phone numbers or emails.
    expect(document.body.textContent).not.toMatch(/\d{5} ?\d{5}|@/);
  });

  it('says so when the member turned off ranking, and at the top level', async () => {
    const data = myLevels();
    data.ranking = 'opted_out';
    data.nextLevelXp = null;
    data.leaderboard.month.entries = data.leaderboard.month.entries.filter((e) => !e.you);
    await open(data);
    expect(
      board().getByText('You turned off gym ranking in Profile, so you are not listed.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Top level reached').length).toBeGreaterThan(0);
  });

  it('renders the Profile link card from the same data', async () => {
    await renderPreview(<XpLinkCard />, { role: 'member', api: levelsApi() });
    const link = await screen.findByRole('link', { name: /Level 7 · 2,340 XP/ });
    expect(link).toHaveAttribute('href', '/member/levels');
    expect(link).toHaveTextContent('660 XP to Level 8');
    expect(within(link).queryByText('Sample data')).not.toBeInTheDocument();
  });

  it('says so when the levels cannot be loaded', async () => {
    await renderPreview(<LevelsPage />, { role: 'member', api: () => ({ status: 500 }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this. Try again.');
  });
});

describe('Levels route', () => {
  it('opens for a member from the member section, also with the preview flag off', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    mockFetch(asRole('member'));
    renderApp('/member/levels');
    expect(await screen.findByRole('heading', { level: 1, name: 'Levels' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Levels' }).length).toBeGreaterThan(0);
    vi.unstubAllEnvs();
  });
});
